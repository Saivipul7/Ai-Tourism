"""Tests for the AI travel assistant chat endpoint."""

from unittest.mock import patch

import pytest
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_chat_fallback_reply(settings):
    settings.GEMINI_API_KEY = ""
    client = APIClient()
    res = client.post(
        "/api/chat/",
        {"message": "What should I pack for a mountain trip?"},
        format="json",
    )
    assert res.status_code == 200
    assert res.data["generated_by"] == "fallback"
    assert "pack" in res.data["reply"].lower()


@pytest.mark.django_db
def test_chat_mocked_gemini_reply(settings):
    settings.GEMINI_API_KEY = "fake-key"
    client = APIClient()

    with patch("apps.chat.views.generate_chat_response") as mock_chat:
        mock_chat.return_value = {
            "reply": "Visit Amber Fort early morning to avoid crowds.",
            "updated_itinerary": None,
            "generated_by": "ai",
        }
        res = client.post(
            "/api/chat/",
            {"message": "Best time to visit Amber Fort?"},
            format="json",
        )
    assert res.status_code == 200
    assert res.data["generated_by"] == "ai"
    assert "Amber Fort" in res.data["reply"]


@pytest.mark.django_db
def test_chat_message_length_validation():
    client = APIClient()
    too_long = "a" * 1005
    res = client.post("/api/chat/", {"message": too_long}, format="json")
    assert res.status_code == 400
    assert res.data["error"] is True
