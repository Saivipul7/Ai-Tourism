"""Strict schema validation for AI and fallback itinerary payloads."""

import json
import re

ALLOWED_TIME_SLOTS = {"morning", "afternoon", "evening"}
DISCLAIMER_TEXT = "All costs are approximate estimates, not live prices."


class ItineraryValidationError(ValueError):
    """Raised when an AI or candidate itinerary does not match the strict schema."""


def strip_code_fences(raw_text: str) -> str:
    """Remove optional markdown code fences (```json ... ```) from LLM output."""
    text = raw_text.strip()
    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, flags=re.DOTALL | re.IGNORECASE)
    if fence_match:
        return fence_match.group(1).strip()
    return text


def _to_non_negative_number(value, field_name: str) -> float:
    """Convert a numeric value to a non-negative float rounded to 2 decimals."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        try:
            value = float(value)
        except (TypeError, ValueError) as exc:
            raise ItineraryValidationError(f"Field '{field_name}' must be numeric.") from exc
    if value < 0:
        raise ItineraryValidationError(f"Field '{field_name}' cannot be negative.")
    return round(float(value), 2)


def parse_and_validate_itinerary(raw_payload, expected_days: int, default_destination: str) -> dict:
    """Parse raw JSON string or dict and validate against the strict itinerary schema."""
    if isinstance(raw_payload, str):
        cleaned = strip_code_fences(raw_payload)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise ItineraryValidationError(f"Invalid JSON returned: {exc}") from exc
    elif isinstance(raw_payload, dict):
        data = raw_payload
    else:
        raise ItineraryValidationError("Itinerary payload must be a JSON string or dict.")

    if not isinstance(data, dict):
        raise ItineraryValidationError("Top-level itinerary JSON must be an object.")

    destination = str(data.get("destination") or default_destination).strip()
    summary = str(data.get("summary") or "").strip()
    if not destination or not summary:
        raise ItineraryValidationError("Itinerary must include non-empty 'destination' and 'summary'.")

    days = data.get("days")
    if not isinstance(days, list) or len(days) != expected_days:
        raise ItineraryValidationError(
            f"'days' must be a list of length {expected_days}, got {len(days) if isinstance(days, list) else type(days).__name__}."
        )

    validated_days = []
    for idx, day_item in enumerate(days, start=1):
        if not isinstance(day_item, dict):
            raise ItineraryValidationError(f"Day {idx} must be an object.")

        day_num = day_item.get("day", idx)
        if not isinstance(day_num, int) or day_num != idx:
            day_num = idx

        title = str(day_item.get("title") or "").strip()
        if not title:
            raise ItineraryValidationError(f"Day {idx} is missing a title.")

        activities = day_item.get("activities")
        if not isinstance(activities, list) or not activities:
            raise ItineraryValidationError(f"Day {idx} must contain a non-empty 'activities' list.")

        validated_activities = []
        for act_idx, act in enumerate(activities, start=1):
            if not isinstance(act, dict):
                raise ItineraryValidationError(f"Day {idx} activity {act_idx} must be an object.")
            time_slot = str(act.get("time_slot") or "").strip().lower()
            if time_slot not in ALLOWED_TIME_SLOTS:
                raise ItineraryValidationError(
                    f"Day {idx} activity {act_idx} has invalid time_slot '{time_slot}'."
                )
            name = str(act.get("name") or "").strip()
            description = str(act.get("description") or "").strip()
            category = str(act.get("category") or "general").strip().lower()
            if not name or not description:
                raise ItineraryValidationError(
                    f"Day {idx} activity {act_idx} must have non-empty name and description."
                )
            estimated_cost = _to_non_negative_number(
                act.get("estimated_cost", 0), f"days[{idx}].activities[{act_idx}].estimated_cost"
            )
            act_payload = {
                "time_slot": time_slot,
                "name": name,
                "description": description,
                "category": category,
                "estimated_cost": estimated_cost,
            }
            # Preserve optional real-data / transparency fields if provided
            for opt_key in (
                "poi_id",
                "latitude",
                "longitude",
                "address",
                "suggested_duration_hours",
                "reason",
                "distance_from_previous_km",
                "travel_time_minutes",
                "is_verified_place",
                "is_cost_estimated",
                "source",
                "website",
                "phone",
                "opening_hours",
            ):
                if opt_key in act and act[opt_key] is not None:
                    act_payload[opt_key] = act[opt_key]
            validated_activities.append(act_payload)

        food_suggestions = day_item.get("food_suggestions", [])
        if not isinstance(food_suggestions, list):
            raise ItineraryValidationError(f"Day {idx} 'food_suggestions' must be a list.")
        validated_foods = [str(item).strip() for item in food_suggestions if str(item).strip()]

        validated_days.append(
            {
                "day": day_num,
                "title": title,
                "activities": validated_activities,
                "food_suggestions": validated_foods,
            }
        )

    raw_breakdown = data.get("budget_breakdown", {})
    if not isinstance(raw_breakdown, dict):
        raw_breakdown = {}
    validated_breakdown = {
        "transportation": _to_non_negative_number(raw_breakdown.get("transportation", 0), "transportation"),
        "accommodation": _to_non_negative_number(raw_breakdown.get("accommodation", 0), "accommodation"),
        "food": _to_non_negative_number(raw_breakdown.get("food", 0), "food"),
        "activities": _to_non_negative_number(raw_breakdown.get("activities", 0), "activities"),
        "miscellaneous": _to_non_negative_number(raw_breakdown.get("miscellaneous", 0), "miscellaneous"),
    }

    travel_tips = data.get("travel_tips", [])
    if not isinstance(travel_tips, list):
        raise ItineraryValidationError("'travel_tips' must be a list.")
    validated_tips = [str(tip).strip() for tip in travel_tips if str(tip).strip()]
    if not validated_tips:
        validated_tips = [
            "Carry reusable water bottles and keep digital copies of travel IDs.",
            "Confirm local transit timings and entry hours in advance.",
        ]

    raw_accommodations = data.get("accommodation_suggestions", [])
    if not isinstance(raw_accommodations, list):
        raw_accommodations = []
    validated_accommodations = [
        str(item).strip() for item in raw_accommodations if str(item).strip()
    ]

    result = {
        "destination": destination,
        "summary": summary,
        "days": validated_days,
        "budget_breakdown": validated_breakdown,
        "estimated_total": 0.0,
        "budget_comparison": {},
        "travel_tips": validated_tips,
        "disclaimer": DISCLAIMER_TEXT,
    }
    if validated_accommodations:
        result["accommodation_suggestions"] = validated_accommodations

    for meta_key in (
        "trip_metadata",
        "transport_plan",
        "weather_summary",
        "accommodation_recommendations",
        "restaurant_recommendations",
        "detailed_budget_breakdown",
        "day_wise_expenses",
        "cost_assumptions",
        "data_sources",
        "last_updated",
    ):
        if meta_key in data and data[meta_key] is not None:
            result[meta_key] = data[meta_key]
    return result
