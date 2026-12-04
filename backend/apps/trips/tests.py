"""Tests for trip generation (AI + fallback), budget logic, and saved trips CRUD."""

import json
from datetime import date, timedelta
from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.destinations.models import Destination

User = get_user_model()


@pytest.mark.django_db
def test_generate_trip_fallback_and_budget_warning(settings):
    settings.GEMINI_API_KEY = ""
    dest = Destination.objects.create(
        name="Jaipur",
        country="India",
        region="Rajasthan",
        description="Royal forts and palaces.",
        estimated_budget=2800,
        best_season="Oct-Mar",
        category="history",
    )

    client = APIClient()
    res = client.post(
        "/api/trips/generate/",
        {
            "destination": dest.id,
            "duration": 3,
            "budget": 2000,  # Intentionally low to trigger budget warning
            "travelers": 2,
            "interests": ["history", "food"],
            "travel_style": "standard",
            "accommodation_preference": "hotel",
        },
        format="json",
    )
    assert res.status_code == 200
    assert res.data["generated_by"] == "fallback"
    assert res.data["destination"] == "Jaipur"
    assert len(res.data["days"]) == 3
    assert res.data["budget_comparison"]["within_budget"] is False
    assert res.data["budget_comparison"]["warning"] is not None
    assert len(res.data["budget_comparison"]["cheaper_alternatives"]) >= 2
    assert res.data["disclaimer"] == "All costs are approximate estimates, not live prices."


@pytest.mark.django_db
def test_generate_trip_validation_errors():
    client = APIClient()
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    res = client.post(
        "/api/trips/generate/",
        {
            "destination": "",
            "duration": 45,
            "budget": -100,
            "travelers": 0,
            "interests": ["invalid_interest"],
            "start_date": yesterday,
        },
        format="json",
    )
    assert res.status_code == 400
    assert res.data["error"] is True


@pytest.mark.django_db
def test_generate_trip_malformed_ai_triggers_fallback(settings):
    settings.GEMINI_API_KEY = "fake-test-key"
    client = APIClient()

    with patch("apps.trips.services.ai_planner._call_gemini_json", return_value="{bad json"):
        res = client.post(
            "/api/trips/generate/",
            {
                "destination": "Goa",
                "duration": 2,
                "budget": 25000,
                "travelers": 1,
                "interests": ["beaches"],
            },
            format="json",
        )
    assert res.status_code == 200
    assert res.data["generated_by"] == "fallback"
    assert len(res.data["days"]) == 2


@pytest.mark.django_db
def test_generate_trip_valid_ai_reconciles_budget(settings):
    settings.GEMINI_API_KEY = "fake-test-key"
    ai_payload = {
        "destination": "Manali",
        "summary": "Mountain escape in Manali.",
        "days": [
            {
                "day": 1,
                "title": "Day 1: Arrival",
                "activities": [
                    {
                        "time_slot": "morning",
                        "name": "Hadimba Temple",
                        "description": "Visit cedar forest temple.",
                        "category": "culture",
                        "estimated_cost": 200,
                    },
                    {
                        "time_slot": "afternoon",
                        "name": "Old Manali Walk",
                        "description": "Explore cafes and riverside.",
                        "category": "food",
                        "estimated_cost": 500,
                    },
                ],
                "food_suggestions": ["Siddu", "Trout"],
            }
        ],
        "budget_breakdown": {
            "transportation": 1000,
            "accommodation": 2000,
            "food": 800,
            "activities": 99999,  # Wrong model arithmetic should be overridden server-side
            "miscellaneous": 300,
        },
        "estimated_total": 99999,
        "travel_tips": ["Carry a warm jacket."],
    }

    client = APIClient()
    with patch("apps.trips.services.ai_planner._call_gemini_json", return_value=json.dumps(ai_payload)):
        res = client.post(
            "/api/trips/generate/",
            {
                "destination": "Manali",
                "duration": 1,
                "budget": 10000,
                "travelers": 1,
                "interests": ["nature"],
            },
            format="json",
        )
    assert res.status_code == 200
    assert res.data["generated_by"] == "ai"
    assert res.data["budget_breakdown"]["activities"] == 700.0
    assert res.data["estimated_total"] == 4800.0
    assert res.data["budget_comparison"]["within_budget"] is True


@pytest.mark.django_db
def test_trip_save_list_owner_isolation_and_delete(settings):
    settings.GEMINI_API_KEY = ""
    user_a = User.objects.create_user(username="usera", email="a@example.com", password="Password123!")
    user_b = User.objects.create_user(username="userb", email="b@example.com", password="Password123!")

    client_a = APIClient()
    client_a.force_authenticate(user=user_a)

    gen_res = client_a.post(
        "/api/trips/generate/",
        {
            "destination": "Udaipur",
            "duration": 2,
            "budget": 15000,
            "travelers": 2,
            "interests": ["history"],
        },
        format="json",
    )
    assert gen_res.status_code == 200

    # Save trip
    save_res = client_a.post(
        "/api/trips/",
        {
            "destination_text": "Udaipur",
            "duration": 2,
            "budget": 15000,
            "travelers": 2,
            "interests": ["history"],
            "travel_style": "standard",
            "accommodation_preference": "hotel",
            "itinerary": gen_res.data,
            "generated_by": gen_res.data["generated_by"],
        },
        format="json",
    )
    assert save_res.status_code == 201
    trip_id = save_res.data["id"]

    # List own trips
    list_a = client_a.get("/api/trips/")
    assert list_a.status_code == 200
    assert list_a.data["count"] == 1

    # Another user cannot see or access it (404)
    client_b = APIClient()
    client_b.force_authenticate(user=user_b)
    list_b = client_b.get("/api/trips/")
    assert list_b.status_code == 200
    assert list_b.data["count"] == 0

    detail_b = client_b.get(f"/api/trips/{trip_id}/")
    assert detail_b.status_code == 404

    del_b = client_b.delete(f"/api/trips/{trip_id}/")
    assert del_b.status_code == 404

    # Owner can view and delete
    detail_a = client_a.get(f"/api/trips/{trip_id}/")
    assert detail_a.status_code == 200

    del_a = client_a.delete(f"/api/trips/{trip_id}/")
    assert del_a.status_code == 204
    assert client_a.get(f"/api/trips/{trip_id}/").status_code == 404


@pytest.mark.django_db
def test_real_poi_fallback_no_repeats_and_6_category_budget(monkeypatch):
    """Verify real retrieved POIs drive fallback clustering, pace, 6-category budget, and honest shortfalls."""
    from apps.trips.services import ai_planner

    mock_real_ctx = {
        "destination_name": "Goa",
        "destination_coords": {"latitude": 15.2993, "longitude": 74.124, "source": "curated_db"},
        "origin_coords": {"name": "Ludhiana", "latitude": 30.9, "longitude": 75.85, "source": "nominatim"},
        "transport_plan": {
            "starting_location": "Ludhiana",
            "destination": "Goa",
            "straight_line_km": 1735.0,
            "road_distance_km": 2120.0,
            "distance_source": "OSRM (OpenStreetMap routing)",
            "distance_is_estimated": False,
            "preferred_transport": "train",
            "recommended_mode": "train",
            "selected_estimate_inr": 26000.0,
            "selected_one_way_hours": 39.0,
            "options": [
                {
                    "mode": "train",
                    "label": "Train (Sleeper / 3AC estimate)",
                    "viable": True,
                    "estimated_round_trip_cost": 26000.0,
                    "cost_range_inr": [18656, 40704],
                    "estimated_one_way_hours": 39.0,
                    "booking_link": {"label": "IRCTC", "url": "https://www.irctc.co.in/nget/train-search"},
                    "note": "Approximate round-trip rail estimate.",
                }
            ],
            "official_links": {},
            "disclaimer": "Transport fares and durations are transparent estimates.",
        },
        "weather": {
            "available": True,
            "source": "Open-Meteo",
            "location": "Goa",
            "current": {"temperature": 29.0, "description": "Clear sky"},
            "daily": [{"date": "2026-12-10", "temp_max": 31.0, "temp_min": 23.0, "precipitation_probability": 5}],
            "forecast_covers_trip": True,
            "availability_note": "Live outlook",
            "suggestions": ["Pack light cotton clothing."],
        },
        "weather_summary_text": "Current: 29.0°C, Clear sky.",
        "attractions": [
            {
                "id": f"n-{i}",
                "name": f"Goa Real Landmark {i}",
                "category": "beach" if i % 2 == 0 else "temple_or_shrine",
                "interest_tags": ["beaches", "temples"],
                "latitude": 15.29 + (i * 0.01),
                "longitude": 74.12 + (i * 0.01),
                "address": f"Coastal Road {i}, Goa",
                "source": "OpenStreetMap Overpass",
                "is_verified_place": True,
            }
            for i in range(1, 16)
        ],
        "restaurants": [
            {
                "id": "r-1",
                "name": "Spice Coastal Kitchen",
                "category": "restaurant",
                "cuisine": "goan",
                "diet_vegetarian": "yes",
                "latitude": 15.30,
                "longitude": 74.13,
                "address": "Panaji, Goa",
                "distance_from_center_km": 1.2,
                "source": "OpenStreetMap Overpass",
            }
        ],
        "accommodations": [
            {
                "id": "h-1",
                "name": "Panaji Youth Hostel",
                "category": "hostel",
                "latitude": 15.31,
                "longitude": 74.11,
                "address": "Panaji, Goa",
                "distance_from_center_km": 1.8,
                "source": "OpenStreetMap Overpass",
            }
        ],
        "data_sources": {
            "places_available": True,
            "places_source": "OpenStreetMap Overpass",
            "places_freshness": "live_external",
            "weather_available": True,
            "weather_source": "Open-Meteo",
            "distance_source": "OSRM",
            "retrieved_at": "2026-12-01T00:00:00Z",
        },
    }

    monkeypatch.setattr(ai_planner, "fetch_destination_context", lambda **kwargs: mock_real_ctx)
    monkeypatch.setattr(ai_planner.settings, "GEMINI_API_KEY", "")

    client = APIClient()
    res = client.post(
        "/api/trips/generate/",
        {
            "starting_location": "Ludhiana",
            "destination": "Goa",
            "duration": 5,
            "budget": 5000,
            "budget_type": "group",
            "adults": 4,
            "children": 0,
            "travel_type": "friends",
            "interests": ["beaches", "temples"],
            "preferred_transport": "train",
            "accommodation_preference": "budget",
            "food_preference": "vegetarian",
            "travel_pace": "relaxed",
        },
        format="json",
    )
    assert res.status_code == 200
    data = res.data
    assert data["generated_by"] == "fallback"
    assert data["budget_comparison"]["within_budget"] is False
    assert data["budget_comparison"]["feasibility_status"] == "insufficient"
    assert len(data["budget_comparison"]["cheaper_alternatives"]) >= 3
    assert data["detailed_budget_breakdown"]["outbound_return_transport"] == 26000.0
    assert len(data["day_wise_expenses"]) == 5

    # Relaxed pace -> 2 stops/day across 5 days -> 10 unique POIs, zero duplicates
    all_names = [act["name"] for day in data["days"] for act in day["activities"]]
    assert len(all_names) == 10
    assert len(set(all_names)) == 10
    assert all(act["is_verified_place"] is True for day in data["days"] for act in day["activities"])
    assert data["accommodation_recommendations"][0]["name"] == "Panaji Youth Hostel"
    assert "Spice Coastal Kitchen" in data["days"][0]["food_suggestions"][0]


@pytest.mark.django_db
def test_ai_grounding_strips_unverified_coords_and_handles_per_person_budget(monkeypatch):
    """Ensure Gemini grounding keeps verified OSM coords and strips any hallucinated coords."""
    from apps.trips.services import ai_planner

    mock_real_ctx = {
        "destination_name": "Jaipur",
        "destination_coords": {"latitude": 26.9124, "longitude": 75.7873, "source": "curated_db"},
        "origin_coords": None,
        "transport_plan": None,
        "weather": {"available": False, "suggestions": [], "daily": [], "current": None},
        "weather_summary_text": "",
        "attractions": [
            {
                "id": "w-101",
                "name": "Hawa Mahal",
                "category": "heritage",
                "interest_tags": ["history", "heritage"],
                "latitude": 26.9239,
                "longitude": 75.8267,
                "address": "Hawa Mahal Road, Jaipur",
                "source": "OpenStreetMap Overpass",
                "is_verified_place": True,
            }
        ],
        "restaurants": [],
        "accommodations": [],
        "data_sources": {
            "places_available": True,
            "places_source": "OpenStreetMap Overpass",
            "places_freshness": "live_external",
            "weather_available": False,
            "weather_source": "Unavailable",
            "distance_source": "Not calculated",
            "retrieved_at": "2026-12-01T00:00:00Z",
        },
    }

    ai_json = (
        '{"destination": "Jaipur", "summary": "Short Jaipur heritage visit.", "days": ['
        '{"day": 1, "title": "Old City Heritage", "activities": ['
        '{"poi_id": "w-101", "time_slot": "morning", "name": "Hawa Mahal", "description": "Iconic facade.", "category": "heritage", "estimated_cost": 400},'
        '{"time_slot": "evening", "name": "Imaginary Plaza", "description": "Stroll.", "category": "culture", "latitude": 99.9, "longitude": 88.8, "estimated_cost": 100}'
        '], "food_suggestions": ["Lassi"]}'
        '], "budget_breakdown": {"transportation": 500, "accommodation": 2500, "food": 1200, "activities": 500, "miscellaneous": 300},'
        '"travel_tips": ["Start early."]}'
    )

    monkeypatch.setattr(ai_planner, "fetch_destination_context", lambda **kwargs: mock_real_ctx)
    monkeypatch.setattr(ai_planner.settings, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(ai_planner, "_call_gemini_json", lambda prompt: ai_json)

    client = APIClient()
    res = client.post(
        "/api/trips/generate/",
        {
            "destination": "Jaipur",
            "duration": 1,
            "budget": 5000,
            "budget_type": "per_person",
            "adults": 2,
            "children": 1,
            "travel_type": "family",
            "interests": ["history", "temples"],
        },
        format="json",
    )
    assert res.status_code == 200
    data = res.data
    assert data["generated_by"] == "ai"
    # Per-person 5000 x (2+1=3) = 15000 group cap
    assert data["budget_comparison"]["user_budget"] == 15000.0
    assert data["trip_metadata"]["travelers"] == 3
    acts = data["days"][0]["activities"]
    assert acts[0]["is_verified_place"] is True
    assert acts[0]["latitude"] == 26.9239
    assert acts[1]["is_verified_place"] is False
    assert "latitude" not in acts[1]


@pytest.mark.django_db
def test_flexible_transport_picks_train_for_tight_long_distance_budget():
    """Vijayawada -> Delhi on INR 30k budget must not auto-select INR 48k flights under flexible mode."""
    from apps.trips.services.real_data import _estimate_intercity_transport_options

    plan = _estimate_intercity_transport_options(
        road_distance_km=1715.8,
        straight_line_km=1391.3,
        adults=3,
        children=0,
        preferred_transport="flexible",
        starting_location="Vijayawada",
        destination_name="Delhi",
        distance_source="OSRM (OpenStreetMap routing)",
        distance_is_estimated=False,
        group_budget=30000.0,
    )
    assert plan["recommended_mode"] == "train"
    assert plan["selected_estimate_inr"] < 20000.0
    assert all(len(opt["cost_range_inr"]) == 2 for opt in plan["options"])


@pytest.mark.django_db
def test_saved_trip_patch_switches_transport_mode():
    """Owner can PATCH preferred_transport and updated itinerary on a saved trip."""
    user = User.objects.create_user(username="patcher", email="patch@example.com", password="Password123!")
    client = APIClient()
    client.force_authenticate(user=user)

    gen = client.post(
        "/api/trips/generate/",
        {"destination": "Jaipur", "duration": 2, "budget": 20000, "travelers": 2, "interests": ["history"]},
        format="json",
    )
    assert gen.status_code == 200
    saved = client.post(
        "/api/trips/",
        {
            "destination_text": "Jaipur",
            "duration": 2,
            "budget": 20000,
            "travelers": 2,
            "interests": ["history"],
            "preferred_transport": "flexible",
            "itinerary": gen.data,
            "estimated_cost": gen.data["estimated_total"],
            "is_within_budget": True,
            "generated_by": "fallback",
        },
        format="json",
    )
    assert saved.status_code == 201
    trip_id = saved.data["id"]

    patched = client.patch(
        f"/api/trips/{trip_id}/",
        {
            "preferred_transport": "train",
            "itinerary": gen.data,
            "estimated_cost": gen.data["estimated_total"],
            "is_within_budget": True,
        },
        format="json",
    )
    assert patched.status_code == 200
    assert patched.data["preferred_transport"] == "train"


