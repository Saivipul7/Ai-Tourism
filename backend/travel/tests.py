from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from unittest.mock import patch

from .ai import AIProviderError
from .models import Destination, Expense, Trip


class TravelApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.destination = Destination.objects.create(
            name="Dharamshala",
            state="Himachal Pradesh",
            description="Mountain air and cedar forests.",
            category="Mountains",
            latitude=32.2190,
            longitude=76.3234,
            starting_price=1800,
            best_for=["Nature", "Adventure"],
            attractions=["Triund", "Bhagsu Waterfall", "Dalai Lama Temple"],
        )

    def test_planner_returns_daywise_itinerary_and_estimates(self):
        response = self.client.post(
            "/api/ai/plan-trip/",
            {
                "destination_id": self.destination.id,
                "budget": 6000,
                "days": 3,
                "travelers": 2,
                "interests": ["Adventure"],
                "transport": "Bike",
                "accommodation": "Budget",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["days"]), 3)
        self.assertIn("estimated_cost", response.data)
        self.assertTrue(response.data["is_estimate"])

    def test_planner_rejects_invalid_duration(self):
        response = self.client.post(
            "/api/ai/plan-trip/",
            {"destination_id": self.destination.id, "budget": 6000, "days": 0},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("days", response.data)

    def test_destination_recommendations_rank_interest_and_budget_matches(self):
        dalhousie = Destination.objects.create(
            name="Dalhousie",
            state="Himachal Pradesh",
            description="Pine forests and mountain views.",
            category="Mountains",
            latitude=32.5387,
            longitude=75.9718,
            starting_price=1800,
            best_for=["Mountains", "Adventure", "Photography"],
            attractions=["Khajjiar", "Dainkund Peak"],
            best_seasons=["March", "April"],
        )
        Destination.objects.create(
            name="Goa",
            state="Goa",
            description="Beaches and coastal villages.",
            category="Coast",
            latitude=15.2993,
            longitude=74.1240,
            starting_price=2200,
            best_for=["Beaches", "Food"],
            attractions=["Old Goa"],
        )

        response = self.client.get(
            "/api/destinations/recommendations/",
            {
                "starting_location": "Phagwara",
                "budget": 6000,
                "days": 3,
                "travelers": 1,
                "interests": "Mountains,Adventure,Photography",
            },
        )

        self.assertEqual(response.status_code, 200)
        recommendations = response.data["recommendations"]
        self.assertEqual(len(recommendations), 3)
        self.assertEqual(recommendations[0]["id"], dalhousie.id)
        self.assertEqual(recommendations[0]["estimated_cost"], 5400)
        self.assertEqual(recommendations[0]["budget_status"], "within")
        self.assertIsNotNone(recommendations[0]["distance_km"])
        self.assertEqual(recommendations[0]["best_seasons"], ["March", "April"])
        self.assertFalse(response.data["weather_available"])

    def test_destination_recommendations_validate_criteria(self):
        response = self.client.get(
            "/api/destinations/recommendations/",
            {"starting_location": "Phagwara", "budget": 0, "days": 3},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("budget", response.data)

    def test_registration_returns_jwt_tokens(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "username": "traveler",
                "email": "traveler@example.com",
                "password": "Travelwise123!",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_trip_and_expense_data_is_user_scoped(self):
        user_model = get_user_model()
        owner = user_model.objects.create_user(username="owner", password="Travelwise123!")
        other = user_model.objects.create_user(username="other", password="Travelwise123!")
        trip = Trip.objects.create(
            user=owner,
            destination=self.destination,
            title="Mountain weekend",
            budget=6000,
            days=2,
            travelers=1,
        )
        self.client.force_authenticate(user=other)
        self.assertEqual(self.client.get("/api/trips/").data["count"], 0)
        response = self.client.post(
            "/api/expenses/",
            {
                "trip": trip.id,
                "category": "food",
                "amount": 500,
                "description": "Dinner",
                "spent_on": "2026-11-17",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Expense.objects.exists())

    def test_chat_fallback_and_empty_message_validation(self):
        response = self.client.post(
            "/api/ai/chat/",
            {"message": "How can I travel on a budget?"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("public transport", response.data["reply"])
        empty_response = self.client.post("/api/ai/chat/", {"message": "  "}, format="json")
        self.assertEqual(empty_response.status_code, 400)

    @patch("travel.views.generate_chat_reply", side_effect=AIProviderError("Provider unavailable."))
    def test_chat_surfaces_configured_provider_errors(self, _provider):
        response = self.client.post(
            "/api/ai/chat/",
            {"message": "What should I see in Dharamshala?"},
            format="json",
        )
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.data["detail"], "Provider unavailable.")

    def test_health_endpoint_reports_service_status(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")

    def test_expense_summary_rejects_non_numeric_trip_id(self):
        user = get_user_model().objects.create_user(username="budgeter", password="Travelwise123!")
        self.client.force_authenticate(user=user)
        response = self.client.get("/api/expenses/summary/?trip=not-a-number")
        self.assertEqual(response.status_code, 400)
