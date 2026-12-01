"""Gemini AI itinerary generator with retry and automatic deterministic fallback."""

import logging

from django.conf import settings

from .budget import reconcile_budget
from .fallback_planner import generate_fallback_itinerary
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
    starting_location: str = "",
    preferred_transport: str = "any",
    weather_context: str = "",
) -> str:
    """Build a strict JSON-only prompt for Gemini itinerary generation."""
    interests_text = ", ".join(interests) if interests else "general sightseeing, local food, culture"
    start_info = f"Start date: {start_date}. " if start_date else ""
    origin_info = f"- Starting location: {starting_location}\n" if starting_location else ""
    transport_info = (
        f"- Preferred transport: {preferred_transport}\n"
        if preferred_transport and preferred_transport != "any"
        else ""
    )
    weather_info = (
        f"- Verified weather context: {weather_context} (tailor outdoor/indoor advice accordingly)\n"
        if weather_context
        else ""
    )
    return (
        "You are TripWise AI, an expert travel planner. Return ONLY valid JSON (no markdown, no prose) "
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
        '          "time_slot": "morning|afternoon|evening",\n'
        '          "name": "string",\n'
        '          "description": "string",\n'
        '          "category": "string",\n'
        '          "estimated_cost": 500\n'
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
        '  "estimated_total": 0,\n'
        '  "budget_comparison": {\n'
        '    "user_budget": 0,\n'
        '    "difference": 0,\n'
        '    "within_budget": true,\n'
        '    "warning": null,\n'
        '    "cheaper_alternatives": []\n'
        "  },\n"
        '  "accommodation_suggestions": ["string"],\n'
        '  "travel_tips": ["string"],\n'
        '  "disclaimer": "All costs are approximate estimates, not live prices."\n'
        "}\n\n"
        f"Trip requirements:\n"
        f"{origin_info}"
        f"- Destination: {destination_name}\n"
        f"- Duration: exactly {duration} days\n"
        f"- Travelers: {travelers}\n"
        f"- Total Budget: {budget} INR (all costs in INR as approximate estimates, not live prices)\n"
        f"- Interests: {interests_text}\n"
        f"- Travel style: {travel_style}\n"
        f"{transport_info}"
        f"- Accommodation preference: {accommodation_preference}\n"
        f"{weather_info}"
        f"- {start_info}Include morning, afternoon, and evening activities for each day. Do not invent live prices or guaranteed hotel availability."
    )


def _call_gemini_json(prompt: str) -> str:
    """Invoke the Gemini API using google-genai with a 30s timeout and JSON mime type."""
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options=types.HttpOptions(timeout=30000, api_version="v1beta"),
    )
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.4,
        ),
    )
    return response.text or ""


def generate_itinerary(
    destination_name: str,
    duration: int,
    budget: float,
    travelers: int,
    interests: list[str] | None = None,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
    start_date: str | None = None,
    destination_obj=None,
    starting_location: str = "",
    preferred_transport: str = "any",
    weather_context: str = "",
) -> tuple[dict, str]:
    """
    Generate a validated itinerary using Gemini AI, retrying once on malformed output,
    and falling back to the deterministic planner on missing key, error, or timeout.

    Returns (itinerary_dict, generated_by) where generated_by is "ai" or "fallback".
    """
    interests_list = interests or []
    dest_daily_budget = float(destination_obj.estimated_budget) if destination_obj else None

    if not settings.GEMINI_API_KEY:
        logger.info("GEMINI_API_KEY not configured; using deterministic fallback planner.")
        itinerary = generate_fallback_itinerary(
            destination_name=destination_name,
            duration=duration,
            budget=budget,
            travelers=travelers,
            interests=interests_list,
            travel_style=travel_style,
            accommodation_preference=accommodation_preference,
            destination_obj=destination_obj,
            starting_location=starting_location,
            preferred_transport=preferred_transport,
            weather_context=weather_context,
        )
        return itinerary, "fallback"

    prompt = _build_gemini_prompt(
        destination_name=destination_name,
        duration=duration,
        budget=budget,
        travelers=travelers,
        interests=interests_list,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        start_date=start_date,
        starting_location=starting_location,
        preferred_transport=preferred_transport,
        weather_context=weather_context,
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
            reconciled = reconcile_budget(
                itinerary=validated,
                user_budget=budget,
                duration=duration,
                travelers=travelers,
                travel_style=travel_style,
                accommodation_preference=accommodation_preference,
                destination_daily_budget=dest_daily_budget,
            )
            return reconciled, "ai"
        except (ItineraryValidationError, Exception) as exc:
            last_error = exc
            logger.warning("Gemini trip generation attempt %s failed: %s", attempt + 1, exc)

    logger.error("All Gemini attempts failed (%s); falling back to deterministic planner.", last_error)
    itinerary = generate_fallback_itinerary(
        destination_name=destination_name,
        duration=duration,
        budget=budget,
        travelers=travelers,
        interests=interests_list,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        destination_obj=destination_obj,
        starting_location=starting_location,
        preferred_transport=preferred_transport,
        weather_context=weather_context,
    )
    return itinerary, "fallback"
