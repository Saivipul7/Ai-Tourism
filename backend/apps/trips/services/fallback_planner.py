"""Deterministic, real-data-driven fallback itinerary generator."""

from .budget import reconcile_budget
from .real_data import (
    attach_real_context_to_itinerary,
    build_personalized_reason,
    cluster_pois_by_day,
    estimate_poi_duration,
    estimate_poi_entry_cost,
    fetch_destination_context,
)
from .validators import DISCLAIMER_TEXT

ACCOMMODATION_GUIDE = {
    "budget": "Budget hostels, dorms, or 1-2 star guesthouses near transit hubs.",
    "hostel": "Shared dorms or private rooms in central backpacker hostels.",
    "budget_hotel": "Clean 2-star to 3-star guesthouses and budget hotels in connected areas.",
    "homestay": "Locally hosted homestays or cottages offering regional meals.",
    "standard": "Comfortable mid-range 3-star hotels near primary sightseeing zones.",
    "hotel": "Mid-range 3-star to 4-star hotels near central sightseeing districts.",
    "premium": "Premium 4-star/5-star hotels or full-service resorts.",
    "resort": "Full-service resorts with leisure grounds and scenic retreat views.",
    "any": "Balanced mix of central guesthouses or mid-range hotels based on budget.",
}


def generate_fallback_itinerary(
    destination_name: str,
    duration: int,
    budget: float,
    travelers: int,
    interests: list[str] | None = None,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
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
    start_date: str | None = None,
    end_date: str | None = None,
    real_context: dict | None = None,
) -> dict:
    """
    Generate a deterministic, real-POI-backed itinerary without calling Gemini.
    Clusters retrieved OpenStreetMap POIs by day, avoids repeats, and runs 6-category budget math.
    """
    eff_adults = max(1, int(adults if adults is not None else max(1, travelers - int(children or 0))))
    eff_children = max(0, int(children or 0))
    eff_travelers = max(1, eff_adults + eff_children)
    interests_list = [i.lower() for i in (interests or [])]

    if real_context is None:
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

    attractions = real_context.get("attractions") or []
    weather_data = real_context.get("weather") or {}
    transport_plan = real_context.get("transport_plan")
    dest_coords = real_context.get("destination_coords")
    day_clusters = cluster_pois_by_day(attractions, duration, travel_pace, dest_coords)

    slots_order = ["morning", "afternoon", "afternoon", "evening"]
    days = []

    for day_num in range(1, duration + 1):
        stops = day_clusters[day_num - 1] if day_num - 1 < len(day_clusters) else []
        activities = []

        if stops:
            for idx, poi in enumerate(stops):
                slot = "morning" if idx == 0 else ("evening" if idx == len(stops) - 1 and len(stops) >= 2 else slots_order[min(idx, 3)])
                entry_cost = estimate_poi_entry_cost(poi, eff_adults, eff_children, travel_style)
                dur_hrs = estimate_poi_duration(poi, travel_pace)
                reason = build_personalized_reason(poi, interests_list, weather_data, travel_type, travel_pace)
                addr_note = f" Located at {poi['address']}." if poi.get("address") else ""
                desc = (
                    f"Visit {poi['name']} ({poi.get('category', 'attraction').replace('_', ' ')}).{addr_note} "
                    f"Suggested duration: ~{dur_hrs} hrs."
                )
                act_entry = {
                    "poi_id": poi.get("id"),
                    "time_slot": slot,
                    "name": poi["name"],
                    "description": desc,
                    "category": (poi.get("interest_tags") or [poi.get("category", "sightseeing")])[0],
                    "estimated_cost": entry_cost,
                    "suggested_duration_hours": dur_hrs,
                    "reason": reason,
                    "is_verified_place": bool(poi.get("is_verified_place", True)),
                    "is_cost_estimated": True,
                    "source": poi.get("source", "OpenStreetMap"),
                }
                for field in ("latitude", "longitude", "address", "website", "phone", "opening_hours"):
                    if poi.get(field) is not None:
                        act_entry[field] = poi[field]
                activities.append(act_entry)
            first_cat = stops[0].get("category", "highlights").replace("_", " ").title()
            day_title = f"Day {day_num}: {stops[0]['name']} & Nearby {first_cat}"
        else:
            # Honest fallback only when OpenStreetMap AND curated attractions returned zero unused entries
            activities.append(
                {
                    "time_slot": "morning",
                    "name": f"Self-Guided Exploration in {destination_name}",
                    "description": (
                        f"OpenStreetMap returned no additional unused landmarks for Day {day_num}. "
                        f"Spend time revisiting a favorite neighborhood or exploring surrounding markets in {destination_name}."
                    ),
                    "category": interests_list[0] if interests_list else "culture",
                    "estimated_cost": 0.0,
                    "suggested_duration_hours": 3.0,
                    "reason": "Flexible day buffer when external POI results are exhausted or offline.",
                    "is_verified_place": False,
                    "is_cost_estimated": True,
                    "source": "Fallback schedule buffer (no unvisited OSM POI available)",
                }
            )
            day_title = f"Day {day_num}: Flexible Neighborhood Discovery"

        days.append(
            {
                "day": day_num,
                "title": day_title,
                "activities": activities,
                "food_suggestions": [
                    f"Check local {food_preference.replace('_', ' ')} eateries near Day {day_num} stops (OpenStreetMap dining unavailable)."
                ],
            }
        )

    travel_tips = []
    if transport_plan:
        travel_tips.append(
            f"Distance from {starting_location} to {destination_name}: ~{transport_plan['road_distance_km']} km road "
            f"({transport_plan['distance_source']}). Verify live bookings before departure."
        )
    if weather_data.get("suggestions"):
        travel_tips.extend(weather_data["suggestions"][:2])
    elif weather_context:
        travel_tips.append(f"Weather note: {weather_context}")
    if destination_obj and destination_obj.best_season:
        travel_tips.append(f"Recommended season for {destination_name}: {destination_obj.best_season}.")
    if not travel_tips:
        travel_tips.append("Confirm opening hours and local transport schedules before setting out each morning.")

    acc_guide = ACCOMMODATION_GUIDE.get((accommodation_preference or "any").lower(), ACCOMMODATION_GUIDE["any"])
    origin_clause = f" starting from {starting_location}" if starting_location else ""
    summary_interests = ", ".join(interests_list) if interests_list else "local highlights"

    itinerary = {
        "destination": destination_name,
        "summary": (
            f"A {duration}-day {travel_pace}-paced {travel_type} plan for {eff_adults} adult(s)"
            f"{f' and {eff_children} child(ren)' if eff_children else ''} to {destination_name}{origin_clause}, "
            f"built from real OpenStreetMap places matched to {summary_interests}."
        ),
        "days": days,
        "budget_breakdown": {
            "transportation": 0,
            "accommodation": 0,
            "food": 0,
            "activities": 0,
            "miscellaneous": 0,
        },
        "accommodation_suggestions": [f"Preferred stay ({accommodation_preference.replace('_', ' ')}): {acc_guide}"],
        "travel_tips": travel_tips,
        "disclaimer": DISCLAIMER_TEXT,
    }

    attach_real_context_to_itinerary(
        itinerary,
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

    dest_daily = float(destination_obj.estimated_budget) if destination_obj else None
    return reconcile_budget(
        itinerary=itinerary,
        user_budget=budget,
        duration=duration,
        travelers=eff_travelers,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        destination_daily_budget=dest_daily,
        adults=eff_adults,
        children=eff_children,
        budget_type=budget_type,
        travel_type=travel_type,
        preferred_transport=preferred_transport,
        food_preference=food_preference,
        travel_pace=travel_pace,
        transport_plan=transport_plan,
        starting_location=starting_location,
    )
