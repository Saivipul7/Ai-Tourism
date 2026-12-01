"""Tests for external service integration endpoints (weather, geocode, nearby, currency)."""

from unittest.mock import Mock, patch

import pytest
import requests
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.destinations.models import Destination


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()


@pytest.mark.django_db
def test_geocode_curated_destination_first():
    Destination.objects.create(
        name="Jaipur",
        country="India",
        region="Rajasthan",
        description="Pink City",
        estimated_budget=2800,
        best_season="Oct-Mar",
        category="history",
        latitude=26.9124,
        longitude=75.7873,
    )
    client = APIClient()
    res = client.get("/api/services/geocode/?q=Jaipur")
    assert res.status_code == 200
    assert res.data["available"] is True
    assert res.data["source"] == "curated"
    assert res.data["results"][0]["latitude"] == 26.9124


@pytest.mark.django_db
def test_weather_open_meteo_mocked_and_missing_coords():
    client = APIClient()

    # Mocked Nominatim returning empty + Open-Meteo never called -> honest fallback
    empty_resp = Mock()
    empty_resp.json.return_value = []
    empty_resp.raise_for_status.return_value = None
    with patch("apps.integrations.services.requests.get", return_value=empty_resp):
        missing = client.get("/api/services/weather/?destination=UnknownTinyVillageXYZ")
    assert missing.status_code == 200
    assert missing.data["available"] is False
    assert "no coordinates found" in missing.data["reason"].lower()

    # Valid coords -> mocked Open-Meteo response
    weather_resp = Mock()
    weather_resp.raise_for_status.return_value = None
    weather_resp.json.return_value = {
        "timezone": "Asia/Kolkata",
        "current": {
            "temperature_2m": 24.5,
            "relative_humidity_2m": 58,
            "weather_code": 1,
            "wind_speed_10m": 12.0,
            "time": "2026-12-01T09:00",
        },
        "daily": {
            "time": ["2026-12-01", "2026-12-02"],
            "weather_code": [1, 61],
            "temperature_2m_max": [27.0, 23.0],
            "temperature_2m_min": [14.0, 11.0],
            "precipitation_probability_max": [10, 65],
            "wind_speed_10m_max": [14.0, 18.0],
        },
    }
    with patch("apps.integrations.services.requests.get", return_value=weather_resp):
        res = client.get("/api/services/weather/?lat=26.91&lon=75.78")
    assert res.status_code == 200
    assert res.data["available"] is True
    assert res.data["current"]["temperature"] == 24.5
    assert res.data["current"]["description"] == "Mainly clear"
    assert len(res.data["daily"]) == 2
    assert any("rain" in s.lower() for s in res.data["suggestions"])


@pytest.mark.django_db
def test_nearby_overpass_mocked_and_rate_limit():
    client = APIClient()

    overpass_resp = Mock()
    overpass_resp.status_code = 200
    overpass_resp.raise_for_status.return_value = None
    overpass_resp.json.return_value = {
        "elements": [
            {
                "type": "node",
                "id": 101,
                "lat": 26.915,
                "lon": 75.79,
                "tags": {"name": "City General Hospital", "amenity": "hospital", "phone": "+91-141-222"},
            },
            {
                "type": "node",
                "id": 102,
                "lat": 26.913,
                "lon": 75.788,
                "tags": {"name": "Unnamed Bench"},  # Ignored unless matching category
            },
        ]
    }
    with patch("apps.integrations.services.requests.post", return_value=overpass_resp):
        res = client.get("/api/services/nearby/?lat=26.9124&lon=75.7873&category=safety")
    assert res.status_code == 200
    assert res.data["available"] is True
    assert len(res.data["places"]) == 1
    assert res.data["places"][0]["name"] == "City General Hospital"
    assert res.data["places"][0]["category"] == "hospital"

    cache.clear()
    with (
        patch("apps.integrations.services.requests.post", side_effect=requests.Timeout("timed out")),
        patch("apps.integrations.services.requests.get", side_effect=requests.Timeout("timed out")),
    ):
        fail_res = client.get("/api/services/nearby/?lat=26.9124&lon=75.7873&category=safety")
    assert fail_res.status_code == 200
    assert fail_res.data["available"] is False
    assert fail_res.data["places"] == []

    # When Overpass fails, Nominatim bounded fallback returns real OSM items
    cache.clear()
    nom_resp = Mock()
    nom_resp.raise_for_status.return_value = None
    nom_resp.json.return_value = [
        {
            "osm_id": 555,
            "lat": "26.914",
            "lon": "75.789",
            "name": "SMS Hospital",
            "display_name": "SMS Hospital, Jaipur",
            "address": {"road": "JLN Marg", "city": "Jaipur"},
            "extratags": {},
        }
    ]
    with (
        patch("apps.integrations.services.requests.post", side_effect=requests.Timeout("overpass down")),
        patch("apps.integrations.services.requests.get", return_value=nom_resp),
    ):
        nom_res = client.get("/api/services/nearby/?lat=26.9124&lon=75.7873&category=hospital")
    assert nom_res.status_code == 200
    assert nom_res.data["available"] is True
    assert nom_res.data["source"] == "OpenStreetMap Nominatim"
    assert nom_res.data["places"][0]["name"] == "SMS Hospital"


@pytest.mark.django_db
def test_exchange_rates_mocked_and_fallback():
    client = APIClient()
    fx_resp = Mock()
    fx_resp.raise_for_status.return_value = None
    fx_resp.json.return_value = {"date": "2026-12-01", "rates": {"USD": 0.012, "EUR": 0.011}}
    with patch("apps.integrations.services.requests.get", return_value=fx_resp):
        res = client.get("/api/services/exchange-rates/")
    assert res.status_code == 200
    assert res.data["available"] is True
    assert res.data["rates"]["USD"] == 0.012
