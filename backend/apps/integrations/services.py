"""External API integration services (Open-Meteo, Nominatim, Overpass, Frankfurter)."""

import logging
import math
from datetime import datetime, timezone

import requests
from django.conf import settings
from django.core.cache import cache

from apps.destinations.models import Destination

logger = logging.getLogger(__name__)

NOMINATIM_HEADERS = {
    "User-Agent": "TripWiseAI/1.0 (Smart Tourism Platform; contact@tripwise-ai.local)",
    "Accept": "application/json",
}

WMO_WEATHER_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snowfall",
    73: "Moderate snowfall",
    75: "Heavy snowfall",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def geocode_place(query: str) -> dict:
    """Resolve a place name into coordinates via curated DB first, then Nominatim."""
    cleaned = (query or "").strip()
    if not cleaned:
        return {"available": False, "results": [], "message": "Enter a location name to search."}

    cache_key = f"geocode:{cleaned.lower()}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    # Check curated DB destinations first to minimize external geocoding requests
    db_matches = Destination.objects.filter(
        name__icontains=cleaned, latitude__isnull=False, longitude__isnull=False
    )[:5]
    if db_matches:
        results = [
            {
                "name": dest.name,
                "display_name": f"{dest.name}, {dest.region}, {dest.country}",
                "latitude": float(dest.latitude),
                "longitude": float(dest.longitude),
                "source": "curated",
            }
            for dest in db_matches
        ]
        payload = {"available": True, "results": results, "source": "curated"}
        cache.set(cache_key, payload, timeout=60 * 60 * 24)
        return payload

    try:
        resp = requests.get(
            f"{settings.GEOCODING_SERVICE_URL}/search",
            params={"q": cleaned, "format": "json", "limit": 5, "addressdetails": 1},
            headers=NOMINATIM_HEADERS,
            timeout=8,
        )
        resp.raise_for_status()
        items = resp.json()
        results = []
        for item in items:
            try:
                lat = float(item["lat"])
                lon = float(item["lon"])
            except (KeyError, TypeError, ValueError):
                continue
            results.append(
                {
                    "name": item.get("name") or item.get("display_name", "").split(",")[0].strip(),
                    "display_name": item.get("display_name", cleaned),
                    "latitude": lat,
                    "longitude": lon,
                    "source": "nominatim",
                }
            )
        payload = {
            "available": True,
            "results": results,
            "source": "nominatim",
            "message": "" if results else f"No coordinates found for '{cleaned}'.",
        }
        cache.set(cache_key, payload, timeout=60 * 60 * 24)
        return payload
    except requests.RequestException as exc:
        logger.warning("Geocoding lookup failed for '%s': %s", cleaned, exc)
        return {
            "available": False,
            "results": [],
            "source": "nominatim",
            "message": "Location search service is temporarily unavailable.",
        }


def reverse_geocode(lat: float, lon: float) -> dict:
    """Resolve coordinates into a human-readable city/region name via Nominatim."""
    cache_key = f"rev_geocode:{round(lat, 3)}:{round(lon, 3)}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        resp = requests.get(
            f"{settings.GEOCODING_SERVICE_URL}/reverse",
            params={"lat": lat, "lon": lon, "format": "json", "zoom": 10},
            headers=NOMINATIM_HEADERS,
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
        addr = data.get("address", {})
        city = (
            addr.get("city")
            or addr.get("town")
            or addr.get("village")
            or addr.get("state_district")
            or addr.get("state")
            or data.get("name")
            or ""
        )
        state = addr.get("state") or ""
        country = addr.get("country") or ""
        label_parts = [p for p in (city, state, country) if p]
        short_label = ", ".join(dict.fromkeys(label_parts)) or data.get("display_name", "")
        payload = {
            "available": True,
            "location": {
                "name": short_label or f"{round(lat, 3)}, {round(lon, 3)}",
                "display_name": data.get("display_name", short_label),
                "latitude": lat,
                "longitude": lon,
            },
        }
        cache.set(cache_key, payload, timeout=60 * 60 * 24)
        return payload
    except requests.RequestException as exc:
        logger.warning("Reverse geocoding failed for (%s, %s): %s", lat, lon, exc)
        return {
            "available": False,
            "location": None,
            "message": "Could not determine your city name from coordinates. Please type it manually.",
        }


def _build_weather_suggestions(current: dict, daily: list[dict]) -> list[str]:
    """Generate honest, data-driven travel suggestions from real forecast fields."""
    suggestions = []
    max_rain = max((d.get("precipitation_probability") or 0) for d in daily) if daily else 0
    min_temp = min((d.get("temp_min") for d in daily if d.get("temp_min") is not None), default=None)
    max_temp = max((d.get("temp_max") for d in daily if d.get("temp_max") is not None), default=None)
    wind = current.get("wind_speed") or 0

    if max_rain >= 50:
        suggestions.append(
            f"High chance of rain (up to {max_rain}%) in the forecast — pack a rain jacket or umbrella and keep indoor backup plans."
        )
    elif max_rain >= 25:
        suggestions.append("Moderate chance of showers — carry light waterproof gear.")

    if min_temp is not None and min_temp <= 12:
        suggestions.append(
            f"Cool lows around {round(min_temp)}°C expected — pack warm layers for mornings and evenings."
        )
    if max_temp is not None and max_temp >= 33:
        suggestions.append(
            f"Warm daytime highs up to {round(max_temp)}°C — schedule outdoor sightseeing early morning and stay hydrated."
        )
    if wind >= 30:
        suggestions.append("Breezy conditions forecast — secure loose gear during coastal or ridge visits.")
    if not suggestions:
        suggestions.append("Mild conditions in the current forecast window — standard breathable layers recommended.")
    return suggestions


def get_weather_forecast(
    lat: float | None = None,
    lon: float | None = None,
    destination_name: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> dict:
    """Fetch real current weather & forecast from Open-Meteo for verified coordinates."""
    resolved_name = destination_name or ""
    if lat is None or lon is None:
        if not destination_name:
            return {
                "available": False,
                "reason": "Coordinates or destination name are required to check weather.",
            }
        geo = geocode_place(destination_name)
        first = (geo.get("results") or [None])[0]
        if not first:
            return {
                "available": False,
                "reason": geo.get("message")
                or f"Coordinates could not be resolved for '{destination_name}'.",
            }
        lat = first["latitude"]
        lon = first["longitude"]
        resolved_name = first.get("display_name") or destination_name

    cache_key = f"weather:{round(lat, 2)}:{round(lon, 2)}"
    cached_base = cache.get(cache_key)

    if cached_base is None:
        try:
            resp = requests.get(
                f"{settings.WEATHER_API_BASE_URL}/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
                    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max",
                    "timezone": "auto",
                    "forecast_days": 14,
                },
                timeout=10,
            )
            resp.raise_for_status()
            raw = resp.json()
        except requests.RequestException as exc:
            logger.warning("Open-Meteo weather request failed for (%s, %s): %s", lat, lon, exc)
            return {
                "available": False,
                "reason": "Live weather data from Open-Meteo is temporarily unavailable.",
            }

        cur_raw = raw.get("current") or {}
        cur_code = cur_raw.get("weather_code")
        current = {
            "temperature": cur_raw.get("temperature_2m"),
            "humidity": cur_raw.get("relative_humidity_2m"),
            "wind_speed": cur_raw.get("wind_speed_10m"),
            "weather_code": cur_code,
            "description": WMO_WEATHER_CODES.get(cur_code, "Conditions available"),
            "time": cur_raw.get("time"),
        }

        daily_raw = raw.get("daily") or {}
        dates = daily_raw.get("time") or []
        codes = daily_raw.get("weather_code") or []
        tmax = daily_raw.get("temperature_2m_max") or []
        tmin = daily_raw.get("temperature_2m_min") or []
        rain = daily_raw.get("precipitation_probability_max") or []
        wmax = daily_raw.get("wind_speed_10m_max") or []

        daily = []
        for idx, day_str in enumerate(dates):
            code = codes[idx] if idx < len(codes) else None
            daily.append(
                {
                    "date": day_str,
                    "weather_code": code,
                    "description": WMO_WEATHER_CODES.get(code, "Forecast available"),
                    "temp_max": tmax[idx] if idx < len(tmax) else None,
                    "temp_min": tmin[idx] if idx < len(tmin) else None,
                    "precipitation_probability": rain[idx] if idx < len(rain) else None,
                    "wind_speed_max": wmax[idx] if idx < len(wmax) else None,
                }
            )

        cached_base = {
            "available": True,
            "source": "Open-Meteo",
            "latitude": lat,
            "longitude": lon,
            "timezone": raw.get("timezone", "auto"),
            "current": current,
            "daily": daily,
            "forecast_start": dates[0] if dates else None,
            "forecast_end": dates[-1] if dates else None,
        }
        cache.set(cache_key, cached_base, timeout=60 * 30)

    all_daily = cached_base.get("daily", [])
    filtered_daily = all_daily
    availability_note = (
        f"Forecast available from {cached_base.get('forecast_start')} to {cached_base.get('forecast_end')}."
        if cached_base.get("forecast_start")
        else ""
    )
    forecast_covers_trip = True

    if start_date:
        matching = [
            d
            for d in all_daily
            if d["date"] >= start_date and (not end_date or d["date"] <= end_date)
        ]
        if matching:
            filtered_daily = matching
        else:
            forecast_covers_trip = False
            filtered_daily = all_daily[:7]
            availability_note = (
                f"Your selected dates are outside Open-Meteo's live 14-day forecast window "
                f"({cached_base.get('forecast_start')} to {cached_base.get('forecast_end')}). "
                f"Showing current conditions and upcoming 7-day outlook."
            )
    else:
        filtered_daily = all_daily[:7]

    return {
        **cached_base,
        "location": resolved_name,
        "daily": filtered_daily[:7],
        "forecast_covers_trip": forecast_covers_trip,
        "availability_note": availability_note,
        "suggestions": _build_weather_suggestions(cached_base["current"], filtered_daily[:7]),
    }


NEARBY_CATEGORY_FILTERS = {
    "hospital": ['node["amenity"="hospital"]', 'way["amenity"="hospital"]', 'node["amenity"="clinic"]'],
    "pharmacy": ['node["amenity"="pharmacy"]', 'way["amenity"="pharmacy"]'],
    "police": ['node["amenity"="police"]', 'way["amenity"="police"]'],
    "atm": ['node["amenity"="atm"]', 'node["amenity"="bank"]["atm"="yes"]'],
    "restaurant": ['node["amenity"="restaurant"]', 'node["amenity"="cafe"]'],
    "hotel": ['node["tourism"="hotel"]', 'node["tourism"="guest_house"]', 'node["tourism"="hostel"]'],
    "attraction": ['node["tourism"="attraction"]', 'node["tourism"="museum"]', 'node["tourism"="viewpoint"]'],
}

NOMINATIM_CATEGORY_TERMS = {
    "hospital": "hospital",
    "police": "police",
    "pharmacy": "pharmacy",
    "atm": "atm",
    "restaurant": "restaurant",
    "hotel": "hotel",
    "attraction": "attraction",
}


def _fallback_nominatim_nearby(
    lat: float,
    lon: float,
    target_categories: list[str],
    radius: int,
) -> list[dict]:
    """Fallback to bounded Nominatim OSM search when Overpass mirrors are overloaded/unavailable."""
    delta_lat = max(radius / 111000.0, 0.025)
    cos_lat = max(abs(math.cos(math.radians(lat))), 0.2)
    delta_lon = delta_lat / cos_lat
    viewbox = f"{lon - delta_lon},{lat + delta_lat},{lon + delta_lon},{lat - delta_lat}"

    places = []
    seen = set()
    for cat in target_categories[:4]:
        term = NOMINATIM_CATEGORY_TERMS.get(cat, cat)
        try:
            resp = requests.get(
                f"{settings.GEOCODING_SERVICE_URL}/search",
                params={
                    "q": term,
                    "format": "json",
                    "limit": 6,
                    "bounded": 1,
                    "viewbox": viewbox,
                    "extratags": 1,
                    "addressdetails": 1,
                },
                headers=NOMINATIM_HEADERS,
                timeout=8,
            )
            resp.raise_for_status()
            items = resp.json()
        except requests.RequestException as exc:
            logger.warning("Nominatim nearby fallback failed for %s: %s", cat, exc)
            continue

        for item in items:
            try:
                el_lat = float(item["lat"])
                el_lon = float(item["lon"])
            except (KeyError, TypeError, ValueError):
                continue

            name = (item.get("name") or item.get("display_name", "").split(",")[0]).strip()
            if not name:
                continue
            dedupe_key = (name.lower(), cat)
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)

            addr = item.get("address") or {}
            addr_parts = [addr.get("road"), addr.get("suburb"), addr.get("city") or addr.get("town")]
            address = ", ".join(p for p in addr_parts if p)
            extratags = item.get("extratags") or {}

            place_item = {
                "id": f"nom-{item.get('osm_id', len(places))}",
                "name": name,
                "category": cat,
                "latitude": el_lat,
                "longitude": el_lon,
                "distance_km": _haversine_km(lat, lon, el_lat, el_lon),
            }
            if address:
                place_item["address"] = address
            phone = extratags.get("phone") or extratags.get("contact:phone")
            if phone:
                place_item["phone"] = phone
            website = extratags.get("website") or extratags.get("contact:website")
            if website:
                place_item["website"] = website
            places.append(place_item)

    return places


def get_nearby_places(
    lat: float,
    lon: float,
    category: str = "safety",
    radius: int = 3000,
) -> dict:
    """Query OpenStreetMap Overpass mirrors (with Nominatim bounded fallback) for real nearby places."""
    clamped_radius = max(500, min(int(radius), 5000))
    cat_key = (category or "safety").strip().lower()

    if cat_key == "safety":
        target_categories = ["hospital", "police", "pharmacy", "atm"]
    elif cat_key == "all":
        target_categories = ["hospital", "police", "pharmacy", "atm", "restaurant", "hotel", "attraction"]
    elif cat_key in NEARBY_CATEGORY_FILTERS:
        target_categories = [cat_key]
    else:
        target_categories = ["hospital", "police", "pharmacy", "atm"]

    cache_key = f"nearby:{round(lat, 3)}:{round(lon, 3)}:{cat_key}:{clamped_radius}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    query_parts = []
    for key in target_categories:
        for selector in NEARBY_CATEGORY_FILTERS[key]:
            query_parts.append(f"{selector}(around:{clamped_radius},{lat},{lon});")

    overpass_ql = f"[out:json][timeout:10];({''.join(query_parts)});out center 35;"
    mirrors = list(
        dict.fromkeys(
            [
                settings.OVERPASS_API_URL,
                "https://overpass.kumi.systems/api/interpreter",
                "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
            ]
        )
    )

    elements = None
    overpass_succeeded = False
    for mirror_url in mirrors:
        try:
            resp = requests.post(
                mirror_url,
                data={"data": overpass_ql},
                headers=NOMINATIM_HEADERS,
                timeout=11,
            )
            if resp.status_code in (429, 502, 503, 504):
                logger.warning("Overpass mirror %s returned %s", mirror_url, resp.status_code)
                continue
            resp.raise_for_status()
            elements = resp.json().get("elements", [])
            overpass_succeeded = True
            break
        except (requests.RequestException, ValueError) as exc:
            logger.warning("Overpass mirror %s failed for (%s, %s): %s", mirror_url, lat, lon, exc)
            continue

    places = []
    source_label = "OpenStreetMap Overpass API"
    if not overpass_succeeded:
        places = _fallback_nominatim_nearby(lat, lon, target_categories, clamped_radius)
        if not places:
            return {
                "available": False,
                "places": [],
                "message": "Nearby places service (Overpass & OpenStreetMap) is temporarily busy. Please try again in a moment.",
            }
        source_label = "OpenStreetMap Nominatim"
    else:
        seen = set()
        for el in elements or []:
            tags = el.get("tags") or {}
            el_lat = el.get("lat") if el.get("lat") is not None else (el.get("center") or {}).get("lat")
            el_lon = el.get("lon") if el.get("lon") is not None else (el.get("center") or {}).get("lon")
            if el_lat is None or el_lon is None:
                continue

            amenity = tags.get("amenity")
            tourism = tags.get("tourism")
            resolved_cat = amenity or tourism
            if not resolved_cat:
                continue
            if resolved_cat == "clinic":
                resolved_cat = "hospital"
            elif resolved_cat == "bank":
                resolved_cat = "atm"
            elif resolved_cat in ("guest_house", "hostel"):
                resolved_cat = "hotel"
            elif resolved_cat in ("museum", "viewpoint"):
                resolved_cat = "attraction"
            elif resolved_cat == "cafe":
                resolved_cat = "restaurant"

            name = (tags.get("name") or "").strip()
            if not name:
                if resolved_cat == "atm" and tags.get("operator"):
                    name = f"{tags['operator']} ATM"
                else:
                    continue

            dedupe_key = (name.lower(), resolved_cat)
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)

            addr_parts = [tags.get("addr:street"), tags.get("addr:suburb"), tags.get("addr:city")]
            address = ", ".join(p for p in addr_parts if p)

            place_item = {
                "id": f"{el.get('type', 'n')}-{el.get('id')}",
                "name": name,
                "category": resolved_cat,
                "latitude": float(el_lat),
                "longitude": float(el_lon),
                "distance_km": _haversine_km(lat, lon, float(el_lat), float(el_lon)),
            }
            if address:
                place_item["address"] = address
            phone = tags.get("phone") or tags.get("contact:phone")
            if phone:
                place_item["phone"] = phone
            website = tags.get("website") or tags.get("contact:website")
            if website:
                place_item["website"] = website
            places.append(place_item)

    # Prioritize safety categories, then nearest distance
    safety_rank = {"hospital": 0, "police": 1, "pharmacy": 2, "atm": 3}
    places.sort(key=lambda p: (safety_rank.get(p["category"], 10), p["distance_km"]))

    payload = {
        "available": True,
        "source": source_label,
        "places": places[:25],
        "message": "" if places else "No named places found within this radius on OpenStreetMap.",
    }
    cache.set(cache_key, payload, timeout=60 * 60)
    return payload


def get_exchange_rates() -> dict:
    """Fetch live INR exchange rates from Frankfurter with timestamp."""
    cache_key = "exchange_rates:INR"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        resp = requests.get(
            settings.EXCHANGE_RATE_API_URL,
            params={"from": "INR", "to": "USD,EUR,GBP,AED,THB,SGD"},
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
        rates = data.get("rates") or {}
        payload = {
            "available": bool(rates),
            "base": "INR",
            "date": data.get("date"),
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "rates": {"INR": 1.0, **rates},
            "source": "Frankfurter (ECB reference rates)",
        }
        cache.set(cache_key, payload, timeout=60 * 60 * 6)
        return payload
    except requests.RequestException as exc:
        logger.warning("Exchange rate fetch failed: %s", exc)
        return {
            "available": False,
            "base": "INR",
            "date": None,
            "fetched_at": None,
            "rates": {"INR": 1.0},
            "message": "Live currency conversion is temporarily unavailable; displaying INR (₹).",
        }
