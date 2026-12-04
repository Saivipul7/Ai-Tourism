"""Gemini AI itinerary generator grounded in real OSM POIs, weather, and routing."""

import json
import logging

from django.conf import settings

from .budget import reconcile_budget
from .fallback_planner import generate_fallback_itinerary
from .real_data import (
    PACE_STOPS_PER_DAY,
    attach_real_context_to_itinerary,
    build_personalized_reason,
    estimate_poi_duration,
    estimate_poi_entry_cost,
    fetch_destination_context,
)
from .validators import ItineraryValidationError, parse_and_validate_itinerary

logger = logging.getLogger(__name__)


def _build_gemini_prompt(
    destination_name: str,
    duration: int,
    budget: float,
    travelers: int,
    interests: list[str],
    travel_style: str,
    accommodation_preference: str,
    start_date: str | None = None,
    end_date: str | None = None,
    starting_location: str = "",
    preferred_transport: str = "any",
    weather_context: str = "",
    adults: int = 1,
    children: int = 0,
    budget_type: str = "group",
    travel_type: str = "solo",
    food_preference: str = "any",
    travel_pace: str = "balanced",
    real_context: dict | None = None,
) -> str:
    """Build a strict JSON-only prompt grounded in retrieved OpenStreetMap POIs and Open-Meteo weather."""
    interests_text = ", ".join(interests) if interests else "general sightseeing, local food, culture"
    stops_target = PACE_STOPS_PER_DAY.get((travel_pace or "balanced").lower(), 3)
    real_ctx = real_context or {}

    attractions_for_prompt = [
        {
            "poi_id": p["id"],
            "name": p["name"],
            "category": p.get("category"),
            "tags": p.get("interest_tags", []),
            "lat": p.get("latitude"),
            "lon": p.get("longitude"),
            "address": p.get("address", ""),
        }
        for p in (real_ctx.get("attractions") or [])[:22]
    ]
    restaurants_for_prompt = [
        {"name": r["name"], "cuisine": r.get("cuisine", ""), "veg": r.get("diet_vegetarian", "unknown")}
        for r in (real_ctx.get("restaurants") or [])[:10]
    ]
    accommodations_for_prompt = [
        {"name": a["name"], "category": a.get("category", "hotel"), "address": a.get("address", "")}
        for a in (real_ctx.get("accommodations") or [])[:8]
    ]

    transport_note = ""
    tplan = real_ctx.get("transport_plan")
    if tplan:
        transport_note = (
            f"- Real origin->destination distance: ~{tplan['road_distance_km']} km road "
            f"(mode: {tplan['recommended_mode']}, est round-trip INR {tplan['selected_estimate_inr']}).\n"
        )

    effective_weather = real_ctx.get("weather_summary_text") or weather_context
    weather_info = (
        f"- Weather outlook: {effective_weather}\n"
        if effective_weather
        else ""
    )
    date_window = f"{start_date} to {end_date}" if (start_date and end_date) else (start_date or "Flexible dates")

    return (
        "You are Dora (The Explorer), a practical smart-tourism planner. Return ONLY valid JSON (no markdown, no prose) "
        "matching this exact schema:\n"
        "{\n"
        '  "destination": "string",\n'
        '  "summary": "string",\n'
        '  "days": [\n'
        "    {\n"
        '      "day": 1,\n'
        '      "title": "string",\n'
        '      "activities": [\n'
        "        {\n"
        '          "poi_id": "string (exact poi_id from provided places list when available)",\n'
        '          "time_slot": "morning|afternoon|evening",\n'
        '          "name": "string (exact place name from provided list)",\n'
        '          "description": "string",\n'
        '          "category": "string",\n'
        '          "suggested_duration_hours": 2.0,\n'
        '          "reason": "string explaining why this place fits interests, pace, weather, and group",\n'
        '          "estimated_cost": 300\n'
        "        }\n"
        "      ],\n"
        '      "food_suggestions": ["string"]\n'
        "    }\n"
        "  ],\n"
        '  "budget_breakdown": {\n'
        '    "transportation": 0,\n'
        '    "accommodation": 0,\n'
        '    "food": 0,\n'
        '    "activities": 0,\n'
        '    "miscellaneous": 0\n'
        "  },\n"
        '  "accommodation_suggestions": ["string"],\n'
        '  "travel_tips": ["string"]\n'
        "}\n\n"
        "Trip requirements:\n"
        f"- Starting location: {starting_location or 'Not specified'}\n"
        f"- Destination: {destination_name}\n"
        f"- Dates / Duration: {date_window} (exactly {duration} days)\n"
        f"- Travelers: {adults} adult(s), {children} child(ren) (total {travelers}, type: {travel_type})\n"
        f"- Budget: {budget} INR ({budget_type.replace('_', ' ')})\n"
        f"- Interests: {interests_text}\n"
        f"- Pace: {travel_pace} (~{stops_target} stops per day)\n"
        f"- Travel style: {travel_style} | Preferred transport: {preferred_transport}\n"
        f"- Stay preference: {accommodation_preference} | Food preference: {food_preference}\n"
        f"{transport_note}"
        f"{weather_info}\n"
        "STRICT GROUNDING RULES:\n"
        "1. Select attractions ONLY from RETRIEVED_ATTRACTIONS below whenever available; preserve exact 'poi_id' and 'name'.\n"
        "2. Never repeat the same attraction across different days. Cluster geographically nearby stops (lat/lon) on the same day.\n"
        "3. Never invent fake hotels, opening hours, phone numbers, ratings, or guaranteed live ticket prices. Keep entry costs realistic in INR for the entire group.\n"
        "4. Tailor activity order and tips to the weather outlook, food preference, children/family suitability, and budget realism.\n\n"
        f"RETRIEVED_ATTRACTIONS: {json.dumps(attractions_for_prompt, ensure_ascii=False)}\n"
        f"RETRIEVED_RESTAURANTS: {json.dumps(restaurants_for_prompt, ensure_ascii=False)}\n"
        f"RETRIEVED_ACCOMMODATIONS: {json.dumps(accommodations_for_prompt, ensure_ascii=False)}\n"
    )


def _call_gemini_json(prompt: str) -> str:
    """Invoke the Gemini API using google-genai with a 30s timeout and JSON mime type."""
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options=types.HttpOptions(timeout=25000, api_version="v1beta"),
    )
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.3,
        ),
    )
    return response.text or ""


def _ground_ai_itinerary(
    validated: dict,
    real_context: dict,
    interests: list[str],
    travel_type: str,
    travel_pace: str,
    adults: int,
    children: int,
    travel_style: str,
) -> dict:
    """
    Reconcile Gemini-selected stops strictly against verified retrieved POIs,
    strip unverified coords, avoid duplicate stops across days, and populate reasons/durations.
    """
    attractions = real_context.get("attractions") or []
    weather = real_context.get("weather") or {}
    poi_by_id = {str(p["id"]): p for p in attractions if p.get("id")}
    poi_by_name = {" ".join(p["name"].lower().split()): p for p in attractions if p.get("name")}
    used_poi_ids = set()
    unused_pool = list(attractions)

    def _next_unused_poi() -> dict | None:
        for candidate in unused_pool:
            cid = str(candidate.get("id") or candidate.get("name"))
            if cid not in used_poi_ids:
                return candidate
        return None

    for day_item in validated.get("days", []):
        cleaned_activities = []
        for act in day_item.get("activities", []):
            pid = str(act.get("poi_id") or "").strip()
            norm_name = " ".join((act.get("name") or "").lower().split())

            matched_poi = poi_by_id.get(pid) or poi_by_name.get(norm_name)
            if not matched_poi and norm_name:
                # Only allow soft substring matching on distinctive multi-char names (avoid generic words like "temple")
                generic_words = {"temple", "mandir", "market", "garden", "palace", "museum", "beach", "hotel"}
                if norm_name not in generic_words:
                    for p_name, p_obj in poi_by_name.items():
                        if p_name not in generic_words and len(p_name) >= 7 and len(norm_name) >= 7:
                            if norm_name in p_name or p_name in norm_name:
                                matched_poi = p_obj
                                break

            # Prevent repeating the exact same verified POI across days
            if matched_poi:
                m_key = str(matched_poi.get("id") or matched_poi.get("name"))
                if m_key in used_poi_ids:
                    matched_poi = _next_unused_poi()
                    if matched_poi:
                        m_key = str(matched_poi.get("id") or matched_poi.get("name"))
                        act["name"] = matched_poi["name"]
                if matched_poi:
                    used_poi_ids.add(m_key)

                act["poi_id"] = matched_poi.get("id")
                act["name"] = matched_poi["name"]
                act["is_verified_place"] = bool(matched_poi.get("is_verified_place", True))
                act["source"] = matched_poi.get("source", "OpenStreetMap")
                for field in ("latitude", "longitude", "address", "website", "phone", "opening_hours"):
                    if matched_poi.get(field) is not None:
                        act[field] = matched_poi[field]
                if not act.get("suggested_duration_hours"):
                    act["suggested_duration_hours"] = estimate_poi_duration(matched_poi, travel_pace)
                if not act.get("reason"):
                    act["reason"] = build_personalized_reason(
                        matched_poi, interests, weather, travel_type, travel_pace
                    )
                if act.get("estimated_cost") is None:
                    act["estimated_cost"] = estimate_poi_entry_cost(matched_poi, adults, children, travel_style)
            else:
                # Never allow hallucinated coordinates or fake verified badges
                act.pop("latitude", None)
                act.pop("longitude", None)
                act["is_verified_place"] = False
                act.setdefault("source", "AI recommendation (unverified coordinates)")
                act.setdefault("suggested_duration_hours", 2.0)

            act["is_cost_estimated"] = True
            cleaned_activities.append(act)

        day_item["activities"] = cleaned_activities

    return validated


def generate_itinerary(
    destination_name: str,
    duration: int,
    budget: float,
    travelers: int,
    interests: list[str] | None = None,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
    start_date: str | None = None,
    end_date: str | None = None,
    destination_obj=None,
    starting_location: str = "",
    preferred_transport: str = "any",
    weather_context: str = "",
    *,
    adults: int | None = None,
    children: int = 0,
    budget_type: str = "group",
    travel_type: str = "solo",
    food_preference: str = "any",
    travel_pace: str = "balanced",
) -> tuple[dict, str]:
    """
    Generate a real-data-grounded itinerary using Gemini AI with automatic retry
    and real-POI-driven deterministic fallback.
    """
    interests_list = interests or []
    eff_adults = max(1, int(adults if adults is not None else max(1, travelers - int(children or 0))))
    eff_children = max(0, int(children or 0))
    eff_travelers = max(1, eff_adults + eff_children)
    dest_daily_budget = float(destination_obj.estimated_budget) if destination_obj else None
    group_budget_val = float(budget) * eff_travelers if (budget_type or "group").lower() == "per_person" else float(budget)

    real_context = fetch_destination_context(
        destination_name=destination_name,
        destination_obj=destination_obj,
        starting_location=starting_location,
        start_date=start_date,
        end_date=end_date,
        interests=interests_list,
        food_preference=food_preference,
        accommodation_preference=accommodation_preference,
        adults=eff_adults,
        children=eff_children,
        preferred_transport=preferred_transport,
        group_budget=group_budget_val,
    )

    if not settings.GEMINI_API_KEY:
        logger.info("GEMINI_API_KEY not configured; using real-data deterministic fallback planner.")
        itinerary = generate_fallback_itinerary(
            destination_name=destination_name,
            duration=duration,
            budget=budget,
            travelers=eff_travelers,
            interests=interests_list,
            travel_style=travel_style,
            accommodation_preference=accommodation_preference,
            destination_obj=destination_obj,
            starting_location=starting_location,
            preferred_transport=preferred_transport,
            weather_context=weather_context,
            adults=eff_adults,
            children=eff_children,
            budget_type=budget_type,
            travel_type=travel_type,
            food_preference=food_preference,
            travel_pace=travel_pace,
            start_date=start_date,
            end_date=end_date,
            real_context=real_context,
        )
        return itinerary, "fallback"

    prompt = _build_gemini_prompt(
        destination_name=destination_name,
        duration=duration,
        budget=budget,
        travelers=eff_travelers,
        interests=interests_list,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        start_date=start_date,
        end_date=end_date,
        starting_location=starting_location,
        preferred_transport=preferred_transport,
        weather_context=weather_context,
        adults=eff_adults,
        children=eff_children,
        budget_type=budget_type,
        travel_type=travel_type,
        food_preference=food_preference,
        travel_pace=travel_pace,
        real_context=real_context,
    )

    last_error = None
    for attempt in range(2):
        try:
            raw_text = _call_gemini_json(prompt)
            validated = parse_and_validate_itinerary(
                raw_payload=raw_text,
                expected_days=duration,
                default_destination=destination_name,
            )
            grounded = _ground_ai_itinerary(
                validated,
                real_context,
                interests_list,
                travel_type,
                travel_pace,
                eff_adults,
                eff_children,
                travel_style,
            )
            attach_real_context_to_itinerary(
                grounded,
                real_context,
                starting_location=starting_location,
                start_date=start_date,
                end_date=end_date,
                duration=duration,
                budget=budget,
                budget_type=budget_type,
                adults=eff_adults,
                children=eff_children,
                travelers=eff_travelers,
                travel_type=travel_type,
                preferred_transport=preferred_transport,
                accommodation_preference=accommodation_preference,
                food_preference=food_preference,
                travel_pace=travel_pace,
                interests=interests_list,
            )
            reconciled = reconcile_budget(
                itinerary=grounded,
                user_budget=budget,
                duration=duration,
                travelers=eff_travelers,
                travel_style=travel_style,
                accommodation_preference=accommodation_preference,
                destination_daily_budget=dest_daily_budget,
                adults=eff_adults,
                children=eff_children,
                budget_type=budget_type,
                travel_type=travel_type,
                preferred_transport=preferred_transport,
                food_preference=food_preference,
                travel_pace=travel_pace,
                transport_plan=real_context.get("transport_plan"),
                starting_location=starting_location,
            )
            return reconciled, "ai"
        except (ItineraryValidationError, Exception) as exc:
            last_error = exc
            logger.warning("Gemini trip generation attempt %s failed: %s", attempt + 1, exc)

    logger.error("All Gemini attempts failed (%s); falling back to real-data planner.", last_error)
    itinerary = generate_fallback_itinerary(
        destination_name=destination_name,
        duration=duration,
        budget=budget,
        travelers=eff_travelers,
        interests=interests_list,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        destination_obj=destination_obj,
        starting_location=starting_location,
        preferred_transport=preferred_transport,
        weather_context=weather_context,
        adults=eff_adults,
        children=eff_children,
        budget_type=budget_type,
        travel_type=travel_type,
        food_preference=food_preference,
        travel_pace=travel_pace,
        start_date=start_date,
        end_date=end_date,
        real_context=real_context,
    )
    return itinerary, "fallback"
