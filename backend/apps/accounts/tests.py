"""Tests for accounts authentication endpoints."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
def test_register_login_refresh_and_me():
    client = APIClient()

    # Register
    reg_res = client.post(
        "/api/auth/register/",
        {
            "username": "alice",
            "email": "alice@example.com",
            "password": "StrongPassword123!",
            "password2": "StrongPassword123!",
        },
        format="json",
    )
    assert reg_res.status_code == 201
    assert "access" in reg_res.data
    assert "refresh" in reg_res.data
    assert reg_res.data["user"]["username"] == "alice"

    # Duplicate user
    dup_res = client.post(
        "/api/auth/register/",
        {
            "username": "alice",
            "email": "alice2@example.com",
            "password": "StrongPassword123!",
            "password2": "StrongPassword123!",
        },
        format="json",
    )
    assert dup_res.status_code == 400

    # Login with username
    login_res = client.post(
        "/api/auth/login/",
        {"username": "alice", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_res.status_code == 200
    access = login_res.data["access"]
    refresh = login_res.data["refresh"]

    # Login with email
    email_login_res = client.post(
        "/api/auth/login/",
        {"username": "alice@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert email_login_res.status_code == 200

    # Wrong password
    bad_login = client.post(
        "/api/auth/login/",
        {"username": "alice", "password": "WrongPassword!"},
        format="json",
    )
    assert bad_login.status_code == 400

    # /me/
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    me_res = client.get("/api/auth/me/")
    assert me_res.status_code == 200
    assert me_res.data["username"] == "alice"
    assert me_res.data["email"] == "alice@example.com"

    # Refresh
    client.credentials()
    refresh_res = client.post("/api/auth/refresh/", {"refresh": refresh}, format="json")
    assert refresh_res.status_code == 200
    assert "access" in refresh_res.data
