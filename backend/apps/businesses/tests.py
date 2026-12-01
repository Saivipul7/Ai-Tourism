"""Tests for role-based permissions, Business Owner listings, and Admin moderation."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import UserProfile
from apps.destinations.models import Destination

User = get_user_model()


@pytest.mark.django_db
def test_business_owner_lifecycle_isolation_and_admin_moderation():
    dest = Destination.objects.create(
        name="Manali",
        country="India",
        region="Himachal Pradesh",
        description="Alpine valley",
        estimated_budget=2600,
        best_season="Mar-Jun",
        category="adventure",
    )

    client = APIClient()

    # Register Tourist
    t_res = client.post(
        "/api/auth/register/",
        {
            "username": "tourist1",
            "email": "tourist1@example.com",
            "password": "Password123!",
            "password2": "Password123!",
            "role": "tourist",
        },
        format="json",
    )
    assert t_res.status_code == 201
    assert t_res.data["user"]["role"] == "tourist"
    tourist_token = t_res.data["access"]

    # Register Business Owner
    o1_res = client.post(
        "/api/auth/register/",
        {
            "username": "owner1",
            "email": "owner1@example.com",
            "password": "Password123!",
            "password2": "Password123!",
            "role": "business_owner",
            "business_name": "Pinewood Homestay",
        },
        format="json",
    )
    assert o1_res.status_code == 201
    assert o1_res.data["user"]["role"] == "business_owner"
    owner1_token = o1_res.data["access"]

    # Self-registering as admin is rejected
    bad_reg = client.post(
        "/api/auth/register/",
        {
            "username": "hacker",
            "email": "hacker@example.com",
            "password": "Password123!",
            "password2": "Password123!",
            "role": "admin",
        },
        format="json",
    )
    assert bad_reg.status_code == 400

    # Second Business Owner
    owner2 = User.objects.create_user(username="owner2", email="o2@example.com", password="Password123!")
    UserProfile.objects.create(user=owner2, role="business_owner")

    # Admin user
    admin_user = User.objects.create_user(
        username="admin1", email="admin1@example.com", password="Password123!", is_staff=True
    )
    UserProfile.objects.create(user=admin_user, role="admin")

    # Tourist cannot create business listing
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tourist_token}")
    forbidden_res = client.post(
        "/api/businesses/mine/",
        {"name": "Unauthorized Stay", "category": "hotel", "description": "Test", "city": "Manali"},
        format="json",
    )
    assert forbidden_res.status_code == 403

    # Owner 1 creates draft listing
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {owner1_token}")
    create_res = client.post(
        "/api/businesses/mine/",
        {
            "destination": dest.id,
            "name": "Pinewood Homestay",
            "category": "hotel",
            "description": "Cozy mountain cottages.",
            "city": "Manali",
            "state": "Himachal Pradesh",
            "price_range": "INR 1,800 / night",
            "status": "draft",
        },
        format="json",
    )
    assert create_res.status_code == 201
    listing_id = create_res.data["id"]
    assert create_res.data["status"] == "draft"

    # Owner 1 edits listing
    patch_res = client.patch(
        f"/api/businesses/mine/{listing_id}/",
        {"phone": "+91-9876543210"},
        format="json",
    )
    assert patch_res.status_code == 200
    assert patch_res.data["phone"] == "+91-9876543210"

    # Owner 1 submits for approval
    sub_res = client.post(f"/api/businesses/mine/{listing_id}/submit/")
    assert sub_res.status_code == 200
    assert sub_res.data["status"] == "pending"

    # Owner 2 cannot view or edit Owner 1's listing
    client.force_authenticate(user=owner2)
    other_res = client.patch(f"/api/businesses/mine/{listing_id}/", {"name": "Hijacked"}, format="json")
    assert other_res.status_code == 404

    # Public endpoint does not show pending listings
    client.force_authenticate(user=None)
    client.credentials()
    pub_before = client.get(f"/api/businesses/public/?destination={dest.id}")
    assert pub_before.status_code == 200
    assert pub_before.data["count"] == 0

    # Owner 1 cannot approve own listing via admin endpoint
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {owner1_token}")
    non_admin = client.post(
        f"/api/admin-panel/listings/{listing_id}/moderate/",
        {"action": "approve"},
        format="json",
    )
    assert non_admin.status_code == 403

    # Admin checks stats & approves listing
    client.credentials()
    client.force_authenticate(user=admin_user)
    stats_res = client.get("/api/admin-panel/stats/")
    assert stats_res.status_code == 200
    assert stats_res.data["listings_pending"] == 1
    assert stats_res.data["destinations_total"] == 1

    mod_res = client.post(
        f"/api/admin-panel/listings/{listing_id}/moderate/",
        {"action": "approve", "admin_notes": "Verified details."},
        format="json",
    )
    assert mod_res.status_code == 200
    assert mod_res.data["status"] == "approved"

    # Public endpoint now includes approved listing
    client.force_authenticate(user=None)
    pub_after = client.get(f"/api/businesses/public/?destination={dest.id}")
    assert pub_after.status_code == 200
    assert pub_after.data["count"] == 1
    assert pub_after.data["results"][0]["name"] == "Pinewood Homestay"

    # Admin can view trips monitor, edit destination, and delete listing
    client.force_authenticate(user=admin_user)
    trips_res = client.get("/api/admin-panel/trips/")
    assert trips_res.status_code == 200

    dest_patch = client.patch(
        f"/api/admin-panel/destinations/{dest.id}/",
        {"estimated_budget": 2900},
        format="json",
    )
    assert dest_patch.status_code == 200
    assert dest_patch.data["estimated_budget"] == 2900.0

    del_res = client.delete(f"/api/admin-panel/listings/{listing_id}/")
    assert del_res.status_code == 204
