"""Real-data destination retrieval, transport routing, and spatial clustering for trip planning."""

from datetime import datetime, timezone
from urllib.parse import quote_plus

from apps.integrations.services import (
    _haversine_km,
    discover_destination_pois,
    geocode_place,
    get_route_distance,
    get_weather_forecast,
)

PACE_STOPS_PER_DAY = {
    "relaxed": 2,
    "balanced": 3,
    "packed": 4,
}

# Realistic per-adult entry ticket estimates (INR) by OSM sub-category; clearly marked as estimates.
CATEGORY_ENTRY_COST_INR = {
    "beach": 0.0,
    "park": 20.0,
    "garden": 30.0,
    "nature_reserve": 100.0,
    "beach_resort": 0.0,
    "viewpoint": 0.0,
    "peak": 0.0,
    "waterfall": 50.0,
    "lake": 0.0,
    "temple_or_shrine": 0.0,
    "market": 0.0,
    "museum": 150.0,
    "gallery": 120.0,
    "heritage": 250.0,
    "castle": 350.0,
    "fort": 300.0,
    "monument": 150.0,
    "ruins": 150.0,
    "palace": 350.0,
    "attraction": 150.0,
    "zoo": 200.0,
    "theme_park": 650.0,
    "aquarium": 350.0,
    "bar": 500.0,
    "pub": 600.0,
    "nightclub": 900.0,
    "theatre": 400.0,
    "cinema": 300.0,
    "sightseeing": 100.0,
    "landmark": 150.0,
}

CATEGORY_DURATION_HOURS = {
    "beach": 2.5,
    "park": 1.5,
    "garden": 1.5,
    "nature_reserve": 3.0,
    "viewpoint": 1.0,
    "peak": 2.5,
    "waterfall": 2.0,
    "temple_or_shrine": 1.5,
    "market": 2.0,
    "museum": 2.0,
    "gallery": 1.5,
    "heritage": 2.0,
    "fort": 2.5,
    "palace": 2.5,
    "attraction": 2.0,
    "zoo": 3.0,
    "theme_park": 4.0,
    "bar": 2.0,
    "pub": 2.0,
    "nightclub": 2.5,
}

CATEGORY_DEFAULT_REASON = {
    "temple_or_shrine": "Verified OpenStreetMap sacred site offering quiet morning cultural insight.",
    "beach": "Verified OpenStreetMap coastal spot ideal for scenic relaxation and shoreline walks.",
    "market": "Verified OpenStreetMap local market for crafts, street flavors, and neighborhood atmosphere.",
    "museum": "Verified OpenStreetMap indoor cultural stop that also works well during rain or midday heat.",
    "heritage": "Verified OpenStreetMap heritage landmark aligned with regional history and architecture.",
    "park": "Verified OpenStreetMap green space suited for an unhurried outdoor break.",
    "viewpoint": "Verified OpenStreetMap scenic viewpoint for panoramic landscape photography.",
    "bar": "Verified OpenStreetMap evening venue suited for local nightlife.",
    "nightclub": "Verified OpenStreetMap nightlife venue for late-evening entertainment.",
}


def estimate_poi_entry_cost(poi: dict, adults: int, children: int, travel_style: str = "standard") -> float:
    """Compute a transparent INR entry/activity cost estimate for a verified OSM POI."""
    cat = (poi.get("category") or "attraction").lower()
    name_low = (poi.get("name") or "").lower()
    base = CATEGORY_ENTRY_COST_INR.get(cat)
    if base is None:
        if any(w in name_low for w in ("fort", "palace", "mahal")):
            base = 300.0
        elif any(w in name_low for w in ("temple", "mandir", "church", "mosque", "gurudwara", "beach", "lake", "park")):
            base = 0.0
        elif "museum" in name_low:
            base = 150.0
        else:
            base = 100.0

    # Style adjustment slightly affects paid optional activities/tours
    factor = 0.85 if travel_style in {"budget", "backpacker"} else 1.15 if travel_style == "luxury" else 1.0
    adult_total = base * max(adults, 1) * factor
    child_total = (base * 0.5) * max(children, 0) * factor
    return round(adult_total + child_total, 2)


def estimate_poi_duration(poi: dict, travel_pace: str = "balanced") -> float:
    """Return suggested visit duration in hours adjusted by travel pace."""
    cat = (poi.get("category") or "attraction").lower()
    base = CATEGORY_DURATION_HOURS.get(cat, 2.0)
    if travel_pace == "relaxed":
        return round(base * 1.2, 1)
    if travel_pace == "packed":
        return round(max(1.0, base * 0.8), 1)
    return round(base, 1)


def _build_official_booking_links(origin: str, destination: str) -> dict:
    """Provide real, official booking/navigation portal URLs without inventing fares or schedules."""
    orig_q = quote_plus(origin or "")
    dest_q = quote_plus(destination or "")
    return {
        "trains": {
            "label": "IRCTC Official Rail Portal",
            "url": "https://www.irctc.co.in/nget/train-search",
        },
        "buses": {
            "label": "RedBus Intercity Bus Search",
            "url": "https://www.redbus.in/",
        },
        "flights": {
            "label": "Google Flights Search",
            "url": f"https://www.google.com/travel/flights?q=Flights+from+{orig_q}+to+{dest_q}",
        },
        "road_route": {
            "label": "Google Maps Directions",
            "url": f"https://www.google.com/maps/dir/?api=1&origin={orig_q}&destination={dest_q}",
        },
    }


def _estimate_intercity_transport_options(
    road_distance_km: float,
    straight_line_km: float,
    adults: int,
    children: int,
    preferred_transport: str,
    starting_location: str,
    destination_name: str,
    distance_source: str,
    distance_is_estimated: bool,
    group_budget: float | None = None,
) -> dict:
    """
    Build realistic round-trip intercity transport estimates based on real origin-destination distance.
    Never invents exact schedules or live fares; clearly labels every number as an estimate.
    """
    links = _build_official_booking_links(starting_location, destination_name)
    effective_pax = max(adults, 1) + 0.5 * max(children, 0)
    round_trip_km = road_distance_km * 2.0

    # Round-trip per-adult INR estimates scaled conservatively for Indian domestic/regional travel
    train_low = round(max(600.0, road_distance_km * 1.1) * 2 * effective_pax, 0)  # Sleeper/3E
    train_high = round(max(1200.0, road_distance_km * 2.4) * 2 * effective_pax, 0)  # 3AC/2AC
    bus_low = round(max(700.0, road_distance_km * 1.4) * 2 * effective_pax, 0)
    bus_high = round(max(1300.0, road_distance_km * 2.5) * 2 * effective_pax, 0)
    car_total = round(max(2500.0, round_trip_km * 13.5), 0)  # Fuel/cab shared per vehicle, ~₹13.5/km

    # Flights only realistic above ~350 km straight-line
    flight_viable = straight_line_km >= 350
    flight_low = round((max(3500.0, 2800.0 + straight_line_km * 2.4)) * 2 * (max(adults, 1) + 0.8 * max(children, 0)), 0)
    flight_high = round((max(5500.0, 4200.0 + straight_line_km * 4.2)) * 2 * (max(adults, 1) + 0.8 * max(children, 0)), 0)

    train_hours = round(max(1.5, road_distance_km / 54.0), 1)
    bus_hours = round(max(1.5, road_distance_km / 42.0), 1)
    car_hours = round(max(1.0, road_distance_km / 50.0), 1)
    flight_hours = round(max(1.0, straight_line_km / 650.0 + 2.5), 1)  # includes airport transit/check-in

    flight_mid = round((flight_low + flight_high) / 2.0, 2) if flight_viable else 0.0
    train_mid = round((train_low + train_high) / 2.0, 2)
    # When user is on a budget where mid train (3AC) exceeds 45% of total budget, benchmark Sleeper/3E side cleanly
    train_est = (
        round((train_low * 1.15), 2)
        if (group_budget and group_budget > 0 and train_mid > group_budget * 0.45)
        else train_mid
    )

    options = [
        {
            "mode": "train",
            "label": "Train (Sleeper / 3AC estimate)",
            "viable": True,
            "estimated_round_trip_cost": train_est,
            "cost_range_inr": [train_low, train_high],
            "estimated_one_way_hours": train_hours,
            "booking_link": links["trains"],
            "note": "Approximate round-trip rail estimate. Verify live IRCTC trains & availability.",
        },
        {
            "mode": "bus",
            "label": "Intercity Bus (AC / Volvo estimate)",
            "viable": road_distance_km <= 1100,
            "estimated_round_trip_cost": round((bus_low + bus_high) / 2.0, 2),
            "cost_range_inr": [bus_low, bus_high],
            "estimated_one_way_hours": bus_hours,
            "booking_link": links["buses"],
            "note": (
                "Approximate round-trip coach estimate."
                if road_distance_km <= 1100
                else "Long road route (>1100 km); consider rail or air, or multi-leg bus breaks."
            ),
        },
        {
            "mode": "car",
            "label": "Car / Private Cab (per vehicle estimate)",
            "viable": road_distance_km <= 900,
            "estimated_round_trip_cost": car_total,
            "cost_range_inr": [round(car_total * 0.85, 0), round(car_total * 1.2, 0)],
            "estimated_one_way_hours": car_hours,
            "booking_link": links["road_route"],
            "note": (
                "Shared group fuel/cab estimate (~INR 13.5/km round trip plus tolls)."
                if road_distance_km <= 900
                else "Long road drive (>900 km); shared fuel/cab estimate shown for comparison."
            ),
        },
        {
            "mode": "flight",
            "label": "Flight + Airport Transfers (estimate)",
            "viable": flight_viable,
            "estimated_round_trip_cost": flight_mid,
            "cost_range_inr": [flight_low, flight_high] if flight_viable else [0, 0],
            "estimated_one_way_hours": flight_hours if flight_viable else None,
            "booking_link": links["flights"],
            "note": (
                "Approximate round-trip economy airfare + local airport transfers."
                if flight_viable
                else "Short distance (<350 km); road or rail is usually faster door-to-door."
            ),
        },
    ]

    pref = (preferred_transport or "any").lower()
    if pref in {"train", "bus", "car", "flight"}:
        selected = next((o for o in options if o["mode"] == pref), options[0])
        recommended_mode = pref
    elif pref in {"flexible", "any", "public_transit"}:
        # Budget-aware smart default: never pick expensive flights when budget cannot sustain airfare + trip costs
        budget_allows_flight = not group_budget or group_budget >= (flight_mid * 2.1)
        if straight_line_km >= 1100 and flight_viable and budget_allows_flight:
            recommended_mode = "flight"
        elif road_distance_km <= 350 and round((bus_low + bus_high) / 2.0, 2) <= train_est:
            recommended_mode = "bus"
        else:
            recommended_mode = "train"
        selected = next((o for o in options if o["mode"] == recommended_mode), options[0])
    else:
        selected = options[0]
        recommended_mode = selected["mode"]

    return {
        "starting_location": starting_location,
        "destination": destination_name,
        "straight_line_km": straight_line_km,
        "road_distance_km": road_distance_km,
        "distance_source": distance_source,
        "distance_is_estimated": distance_is_estimated,
        "preferred_transport": pref,
        "recommended_mode": recommended_mode,
        "selected_estimate_inr": selected["estimated_round_trip_cost"],
        "selected_one_way_hours": selected["estimated_one_way_hours"],
        "options": options,
        "official_links": links,
        "disclaimer": "Transport fares and durations are transparent estimates, not live carrier schedules.",
    }


def fetch_destination_context(
    destination_name: str,
    destination_obj=None,
    starting_location: str = "",
    start_date: str | None = None,
    end_date: str | None = None,
    interests: list[str] | None = None,
    food_preference: str = "any",
    accommodation_preference: str = "standard",
    adults: int = 1,
    children: int = 0,
    preferred_transport: str = "any",
    group_budget: float | None = None,
) -> dict:
    """
    Gather live/cached external context for a trip:
      - Origin & destination coordinates
      - Real road/OSRM distance & transport options
      - Open-Meteo weather forecast
      - OpenStreetMap real attractions, restaurants, and accommodations
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    dest_lat = float(destination_obj.latitude) if (destination_obj and destination_obj.latitude is not None) else None
    dest_lon = float(destination_obj.longitude) if (destination_obj and destination_obj.longitude is not None) else None
    dest_geo_source = "curated_db" if (dest_lat is not None and dest_lon is not None) else "unavailable"

    if dest_lat is None or dest_lon is None:
        geo_res = geocode_place(destination_name)
        if geo_res.get("available") and geo_res.get("results"):
            top = geo_res["results"][0]
            dest_lat = float(top["latitude"])
            dest_lon = float(top["longitude"])
            dest_geo_source = "curated_db" if top.get("source") == "curated" else "live_external"

    origin_coords = None
    transport_plan = None
    if starting_location:
        orig_geo = geocode_place(starting_location)
        if orig_geo.get("available") and orig_geo.get("results"):
            top_orig = orig_geo["results"][0]
            origin_coords = {
                "name": top_orig.get("name") or starting_location,
                "latitude": float(top_orig["latitude"]),
                "longitude": float(top_orig["longitude"]),
                "source": top_orig.get("source", "nominatim"),
            }
            if dest_lat is not None and dest_lon is not None:
                route = get_route_distance(
                    origin_coords["latitude"],
                    origin_coords["longitude"],
                    dest_lat,
                    dest_lon,
                )
                transport_plan = _estimate_intercity_transport_options(
                    road_distance_km=route["road_distance_km"],
                    straight_line_km=route["straight_line_km"],
                    adults=adults,
                    children=children,
                    preferred_transport=preferred_transport,
                    starting_location=starting_location,
                    destination_name=destination_name,
                    distance_source=route["source"],
                    distance_is_estimated=route["is_estimated"],
                    group_budget=group_budget,
                )

    weather_data = {"available": False, "suggestions": [], "daily": [], "current": None}
    poi_data = {
        "available": False,
        "sources": [],
        "from_cache": False,
        "retrieved_at": now_iso,
        "attractions": [],
        "restaurants": [],
        "accommodations": [],
    }

    if dest_lat is not None and dest_lon is not None:
        weather_data = get_weather_forecast(
            lat=dest_lat,
            lon=dest_lon,
            destination_name=destination_name,
            start_date=start_date,
            end_date=end_date,
        )
        poi_data = discover_destination_pois(
            lat=dest_lat,
            lon=dest_lon,
            destination_name=destination_name,
            interests=interests,
            food_preference=food_preference,
            accommodation_preference=accommodation_preference,
        )

    curated_attractions_fallback = []
    if not poi_data.get("attractions") and destination_obj and isinstance(destination_obj.attractions, list):
        for idx, item in enumerate(destination_obj.attractions):
            if isinstance(item, str) and item.strip():
                curated_attractions_fallback.append(
                    {
                        "id": f"curated-{destination_obj.id}-{idx}",
                        "name": item.strip(),
                        "category": destination_obj.category or "sightseeing",
                        "interest_tags": [destination_obj.category or "culture"],
                        "latitude": dest_lat,
                        "longitude": dest_lon,
                        "source": "Curated Destination Catalogue (OSM unavailable)",
                        "retrieved_at": now_iso,
                        "is_verified_place": False,
                    }
                )

    effective_attractions = poi_data.get("attractions") or curated_attractions_fallback
    weather_summary_text = ""
    if weather_data.get("available"):
        cur = weather_data.get("current") or {}
        daily = weather_data.get("daily") or []
        parts = []
        if cur.get("temperature") is not None:
            parts.append(f"Current: {cur['temperature']}°C, {cur.get('description', '')}")
        if daily:
            highs = [d.get("temp_max") for d in daily if d.get("temp_max") is not None]
            lows = [d.get("temp_min") for d in daily if d.get("temp_min") is not None]
            rain_max = max((d.get("precipitation_probability") or 0 for d in daily), default=0)
            if highs and lows:
                parts.append(f"Range: {min(lows)}°C to {max(highs)}°C, max rain probability {rain_max}%")
        if weather_data.get("availability_note"):
            parts.append(weather_data["availability_note"])
        weather_summary_text = ". ".join(parts)

    return {
        "destination_name": destination_name,
        "destination_coords": (
            {"latitude": dest_lat, "longitude": dest_lon, "source": dest_geo_source}
            if dest_lat is not None and dest_lon is not None
            else None
        ),
        "origin_coords": origin_coords,
        "transport_plan": transport_plan,
        "weather": weather_data,
        "weather_summary_text": weather_summary_text,
        "attractions": effective_attractions,
        "restaurants": poi_data.get("restaurants", []),
        "accommodations": poi_data.get("accommodations", []),
        "data_sources": {
            "places_available": bool(poi_data.get("attractions")),
            "places_source": (
                ", ".join(poi_data["sources"])
                if poi_data.get("sources")
                else ("Curated DB fallback" if curated_attractions_fallback else "Unavailable")
            ),
            "places_freshness": (
                "cached_external"
                if poi_data.get("from_cache")
                else ("live_external" if poi_data.get("attractions") else "curated_fallback")
            ),
            "weather_available": bool(weather_data.get("available")),
            "weather_source": weather_data.get("source") if weather_data.get("available") else "Unavailable",
            "distance_source": transport_plan["distance_source"] if transport_plan else "Not calculated (no origin)",
            "retrieved_at": poi_data.get("retrieved_at") or now_iso,
        },
    }


def cluster_pois_by_day(
    pois: list[dict],
    duration: int,
    travel_pace: str = "balanced",
    center_coords: dict | None = None,
) -> list[list[dict]]:
    """
    Assign unique real POIs across trip days using nearest-neighbor geographic clustering
    so stops on the same day are close together and never duplicated across days.
    """
    stops_per_day = PACE_STOPS_PER_DAY.get((travel_pace or "balanced").lower(), 3)
    remaining = list(pois)
    day_clusters: list[list[dict]] = []

    for _ in range(duration):
        if not remaining:
            day_clusters.append([])
            continue

        # Seed the day with the highest-priority remaining POI (list is already interest-ranked)
        seed = remaining.pop(0)
        day_stops = [seed]

        for _slot in range(stops_per_day - 1):
            if not remaining:
                break
            prev = day_stops[-1]
            p_lat, p_lon = prev.get("latitude"), prev.get("longitude")
            if p_lat is not None and p_lon is not None:
                # Pick nearest among top candidates to stay geographically clustered AND interest-aligned
                candidate_pool = remaining[:15]
                best_idx = min(
                    range(len(candidate_pool)),
                    key=lambda idx: (
                        _haversine_km(
                            p_lat,
                            p_lon,
                            candidate_pool[idx].get("latitude") or p_lat,
                            candidate_pool[idx].get("longitude") or p_lon,
                        )
                        if candidate_pool[idx].get("latitude") is not None
                        else 99.0
                    ),
                )
                day_stops.append(remaining.pop(best_idx))
            else:
                day_stops.append(remaining.pop(0))

        day_clusters.append(day_stops)

    return day_clusters


def enrich_day_stop_distances(activities: list[dict]) -> list[dict]:
    """Compute realistic road-factor distance & travel time between consecutive stops on a day."""
    prev_coords = None
    for act in activities:
        lat = act.get("latitude")
        lon = act.get("longitude")
        if prev_coords is not None and lat is not None and lon is not None:
            straight_km = _haversine_km(prev_coords[0], prev_coords[1], float(lat), float(lon))
            approx_road_km = round(straight_km * 1.25, 2)
            travel_mins = max(5, round((approx_road_km / 22.0) * 60)) if approx_road_km > 0.2 else 5
            act["distance_from_previous_km"] = approx_road_km
            act["travel_time_minutes"] = travel_mins
        else:
            act.setdefault("distance_from_previous_km", None)
            act.setdefault("travel_time_minutes", None)

        if lat is not None and lon is not None:
            prev_coords = (float(lat), float(lon))
    return activities


def build_personalized_reason(
    poi: dict,
    interests: list[str] | None,
    weather_data: dict | None,
    travel_type: str = "solo",
    travel_pace: str = "balanced",
) -> str:
    """Build an honest, preference-aware explanation for why a retrieved POI is included."""
    interest_set = {i.lower() for i in (interests or [])}
    poi_tags = set(poi.get("interest_tags") or [])
    matched = sorted(interest_set & poi_tags)
    cat = (poi.get("category") or "attraction").lower()

    parts = []
    if matched:
        parts.append(f"Matches your {', '.join(matched)} interest(s)")
    else:
        parts.append(CATEGORY_DEFAULT_REASON.get(cat, f"Top nearby OpenStreetMap {cat.replace('_', ' ')}"))

    if weather_data and weather_data.get("available"):
        daily = weather_data.get("daily") or []
        max_rain = max((d.get("precipitation_probability") or 0 for d in daily), default=0)
        if cat in {"museum", "gallery", "temple_or_shrine", "market"} and max_rain >= 50:
            parts.append("sheltered/indoor-friendly choice given forecast rain risk")
        elif cat in {"beach", "viewpoint", "park", "peak", "waterfall"}:
            parts.append("best enjoyed during clear daylight hours per weather outlook")

    if travel_type == "family" and cat in {"park", "beach", "lake", "zoo", "museum"}:
        parts.append("easy family-friendly stop")
    elif travel_pace == "relaxed":
        parts.append("paced for an unhurried visit")

    return "; ".join(parts).capitalize() + "."


def attach_real_context_to_itinerary(
    itinerary: dict,
    real_context: dict,
    *,
    starting_location: str = "",
    start_date: str | None = None,
    end_date: str | None = None,
    duration: int = 1,
    budget: float = 0.0,
    budget_type: str = "group",
    adults: int = 1,
    children: int = 0,
    travelers: int = 1,
    travel_type: str = "solo",
    preferred_transport: str = "any",
    accommodation_preference: str = "standard",
    food_preference: str = "any",
    travel_pace: str = "balanced",
    interests: list[str] | None = None,
) -> dict:
    """Attach verified OSM accommodations/restaurants, weather, transport plan, and metadata."""
    from .budget import ACCOMMODATION_ROOM_RATES

    weather = real_context.get("weather") or {}
    transport_plan = real_context.get("transport_plan")
    restaurants = real_context.get("restaurants") or []
    accommodations = real_context.get("accommodations") or []

    # Ground day-wise distances & ensure restaurant pairing per day when available
    days = itinerary.get("days") or []
    for day_idx, day_item in enumerate(days):
        enrich_day_stop_distances(day_item.get("activities") or [])
        if restaurants:
            # Pick 2-3 unique real OSM restaurants rotated across days
            offset = (day_idx * 2) % len(restaurants)
            day_rests = [restaurants[(offset + k) % len(restaurants)] for k in range(min(3, len(restaurants)))]
            food_lines = []
            for r in day_rests:
                extra = []
                if r.get("cuisine"):
                    extra.append(r["cuisine"])
                if food_preference in {"vegetarian", "vegan"}:
                    if r.get(f"diet_{food_preference}") == "yes":
                        extra.append(f"{food_preference} confirmed in OSM")
                    else:
                        extra.append("diet tag not specified in OSM — verify menu locally")
                if r.get("address"):
                    extra.append(r["address"])
                detail_str = f" ({'; '.join(extra)})" if extra else ""
                food_lines.append(f"{r['name']}{detail_str} [OpenStreetMap]")
            if food_lines:
                day_item["food_suggestions"] = food_lines

    est_room_rate = ACCOMMODATION_ROOM_RATES.get((accommodation_preference or "any").lower(), 2200.0)
    acc_recs = []
    for stay in accommodations[:6]:
        entry = {
            "id": stay.get("id"),
            "name": stay["name"],
            "category": stay.get("category", "hotel"),
            "latitude": stay.get("latitude"),
            "longitude": stay.get("longitude"),
            "address": stay.get("address"),
            "distance_from_center_km": stay.get("distance_from_center_km"),
            "estimated_room_rate_inr": est_room_rate,
            "is_price_estimated": True,
            "is_verified_place": True,
            "source": stay.get("source", "OpenStreetMap"),
        }
        for opt in ("website", "phone", "stars"):
            if stay.get(opt):
                entry[opt] = stay[opt]
        acc_recs.append(entry)

    rest_recs = []
    for rest in restaurants[:8]:
        entry = {
            "id": rest.get("id"),
            "name": rest["name"],
            "category": rest.get("category", "restaurant"),
            "cuisine": rest.get("cuisine"),
            "diet_vegetarian": rest.get("diet_vegetarian"),
            "diet_vegan": rest.get("diet_vegan"),
            "latitude": rest.get("latitude"),
            "longitude": rest.get("longitude"),
            "address": rest.get("address"),
            "distance_from_center_km": rest.get("distance_from_center_km"),
            "is_verified_place": True,
            "source": rest.get("source", "OpenStreetMap"),
        }
        for opt in ("website", "phone", "opening_hours"):
            if rest.get(opt):
                entry[opt] = rest[opt]
        rest_recs.append(entry)

    if acc_recs and not itinerary.get("accommodation_suggestions"):
        itinerary["accommodation_suggestions"] = [
            f"{a['name']} ({a['category'].replace('_', ' ')}{', ' + a['address'] if a.get('address') else ''}) — Est. ~INR {int(est_room_rate):,}/night/room [OpenStreetMap]"
            for a in acc_recs[:4]
        ]

    itinerary["trip_metadata"] = {
        "starting_location": starting_location,
        "destination": real_context.get("destination_name") or itinerary.get("destination"),
        "destination_coords": real_context.get("destination_coords"),
        "origin_coords": real_context.get("origin_coords"),
        "start_date": start_date,
        "end_date": end_date,
        "duration": duration,
        "budget": budget,
        "budget_type": budget_type,
        "adults": adults,
        "children": children,
        "travelers": travelers,
        "travel_type": travel_type,
        "preferred_transport": preferred_transport,
        "accommodation_preference": accommodation_preference,
        "food_preference": food_preference,
        "travel_pace": travel_pace,
        "interests": interests or [],
    }
    if transport_plan:
        itinerary["transport_plan"] = transport_plan
    itinerary["weather_summary"] = {
        "available": bool(weather.get("available")),
        "source": weather.get("source") if weather.get("available") else "Unavailable",
        "location": weather.get("location") or real_context.get("destination_name"),
        "current": weather.get("current"),
        "daily": weather.get("daily", []),
        "forecast_covers_trip": weather.get("forecast_covers_trip", False),
        "availability_note": weather.get("availability_note") or (weather.get("message") if not weather.get("available") else ""),
        "suggestions": weather.get("suggestions", []),
    }
    itinerary["accommodation_recommendations"] = acc_recs
    itinerary["restaurant_recommendations"] = rest_recs
    itinerary["data_sources"] = real_context.get("data_sources", {})
    itinerary["last_updated"] = (real_context.get("data_sources") or {}).get(
        "retrieved_at", datetime.now(timezone.utc).isoformat()
    )
    return itinerary

