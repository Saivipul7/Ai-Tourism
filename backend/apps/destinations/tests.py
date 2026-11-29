"""Tests for destination discovery endpoints."""

import pytest
from rest_framework.test import APIClient

from apps.destinations.models import Destination


@pytest.mark.django_db
def test_destinations_list_filter_detail_and_404():
    goa = Destination.objects.create(
        name="Goa",
        country="India",
        region="Konkan",
        description="Beaches and coastal culture.",
        estimated_budget=3200,
        best_season="Nov-Feb",
        category="beach",
    )
    Destination.objects.create(
        name="Dubai",
        country="UAE",
        region="Middle East",
        description="Modern skyline and desert.",
        estimated_budget=9500,
        best_season="Nov-Mar",
        category="city",
    )

    client = APIClient()

    # List
    list_res = client.get("/api/destinations/")
    assert list_res.status_code == 200
    assert list_res.data["count"] == 2

    # Filter by category
    cat_res = client.get("/api/destinations/?category=beach")
    assert cat_res.status_code == 200
    assert cat_res.data["count"] == 1
    assert cat_res.data["results"][0]["name"] == "Goa"

    # Filter by max_budget
    budget_res = client.get("/api/destinations/?max_budget=4000")
    assert budget_res.status_code == 200
    assert budget_res.data["count"] == 1
    assert budget_res.data["results"][0]["name"] == "Goa"

    # Filter by search
    search_res = client.get("/api/destinations/?search=skyline")
    assert search_res.status_code == 200
    assert search_res.data["count"] == 1
    assert search_res.data["results"][0]["name"] == "Dubai"

    # Detail
    detail_res = client.get(f"/api/destinations/{goa.id}/")
    assert detail_res.status_code == 200
    assert detail_res.data["name"] == "Goa"

    # 404
    missing_res = client.get("/api/destinations/99999/")
    assert missing_res.status_code == 404
