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

    # Login with email (case-insensitive)
    email_login_res = client.post(
        "/api/auth/login/",
        {"username": "ALICE@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert email_login_res.status_code == 200

    # Login with explicit email field and stale Authorization header
    client.credentials(HTTP_AUTHORIZATION="Bearer expired.invalid.token")
    email_field_res = client.post(
        "/api/auth/login/",
        {"email": "alice@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert email_field_res.status_code == 200
    assert "access" in email_field_res.data
    client.credentials()

    # Wrong password returns clean message (not raw ErrorDetail list repr)
    bad_login = client.post(
        "/api/auth/login/",
        {"username": "alice@example.com", "password": "WrongPassword!"},
        format="json",
    )
    assert bad_login.status_code == 400
    assert bad_login.data["message"] == "Invalid credentials."

    # Non-existent account
    missing_login = client.post(
        "/api/auth/login/",
        {"username": "nonexistent@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert missing_login.status_code == 400
    assert missing_login.data["message"] == "Invalid credentials."

    # Inactive account returns explicit inactive message
    alice_user = User.objects.get(username="alice")
    alice_user.is_active = False
    alice_user.save(update_fields=["is_active"])
    inactive_login = client.post(
        "/api/auth/login/",
        {"username": "alice@example.com", "password": "StrongPassword123!"},
        format="json",
    )
    assert inactive_login.status_code == 400
    assert inactive_login.data["message"] == "This account is inactive."
    alice_user.is_active = True
    alice_user.save(update_fields=["is_active"])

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


@pytest.mark.django_db
def test_csrf_bootstrap_and_browser_enforcement():
    User.objects.create_user(
        username="csrfuser",
        email="csrfuser@example.com",
        password="StrongPassword123!",
    )

    csrf_client = APIClient(enforce_csrf_checks=True)

    # 1. Bootstrap endpoint issues csrftoken cookie and JSON token
    csrf_res = csrf_client.get("/api/auth/csrf/", HTTP_ORIGIN="http://localhost:5173")
    assert csrf_res.status_code == 200
    token = csrf_res.data["csrfToken"]
    assert token
    assert "csrftoken" in csrf_res.cookies

    # 2. Browser unsafe request without X-CSRFToken is blocked with 403
    no_header_res = csrf_client.post(
        "/api/auth/login/",
        {"username": "csrfuser", "password": "StrongPassword123!"},
        format="json",
        HTTP_ORIGIN="http://localhost:5173",
    )
    assert no_header_res.status_code == 403
    assert no_header_res.json()["code"] == "csrf_failed"

    # 3. Untrusted origin is rejected with 403 even with a token
    evil_res = csrf_client.post(
        "/api/auth/login/",
        {"username": "csrfuser", "password": "StrongPassword123!"},
        format="json",
        HTTP_ORIGIN="https://evil.example",
        HTTP_X_CSRFTOKEN=token,
    )
    assert evil_res.status_code == 403
    assert evil_res.json()["code"] == "csrf_failed"

    # 4. Trusted origin + matching cookie & X-CSRFToken succeeds
    ok_res = csrf_client.post(
        "/api/auth/login/",
        {"username": "csrfuser", "password": "StrongPassword123!"},
        format="json",
        HTTP_ORIGIN="http://localhost:5173",
        HTTP_X_CSRFTOKEN=token,
    )
    assert ok_res.status_code == 200
    access = ok_res.data["access"]

    # 5. Authenticated PATCH also enforces CSRF (missing header -> 403, valid header -> 200)
    csrf_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    patch_fail = csrf_client.patch(
        "/api/auth/me/",
        {"city": "Blocked"},
        format="json",
        HTTP_ORIGIN="http://localhost:5173",
    )
    assert patch_fail.status_code == 403

    patch_ok = csrf_client.patch(
        "/api/auth/me/",
        {"city": "Jaipur"},
        format="json",
        HTTP_ORIGIN="http://localhost:5173",
        HTTP_X_CSRFTOKEN=token,
    )
    assert patch_ok.status_code == 200
    assert patch_ok.data["city"] == "Jaipur"

