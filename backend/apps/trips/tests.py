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
