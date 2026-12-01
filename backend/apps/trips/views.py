"""Views for trip generation (public + throttled) and saved trip CRUD (owner-only)."""

from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Trip
from .serializers import TripGenerateSerializer, TripSerializer
from .services.ai_planner import generate_itinerary


class TripGenerateView(APIView):
    """
    Generate a personalized itinerary using Gemini AI with automatic deterministic fallback.
    Public endpoint with strict rate throttling; optionally saves if authenticated and save=true.
    """

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_generate"
    serializer_class = TripGenerateSerializer

    def post(self, request):
        serializer = TripGenerateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        dest_obj = data["destination_obj"]
        dest_name = data["destination_name"]
        starting_location = (data.get("starting_location") or "").strip()
        duration = data["duration"]
        budget = float(data["budget"])
        travelers = data["travelers"]
        interests = data["interests"]
        travel_style = data["travel_style"]
        preferred_transport = data.get("preferred_transport", "any")
        accommodation = data["accommodation_preference"]
        start_date = data.get("start_date")
        end_date = data.get("end_date")
        weather_context = (data.get("weather_context") or "").strip()

        itinerary, generated_by = generate_itinerary(
            destination_name=dest_name,
            duration=duration,
            budget=budget,
            travelers=travelers,
            interests=interests,
            travel_style=travel_style,
            accommodation_preference=accommodation,
            start_date=start_date.isoformat() if start_date else None,
            destination_obj=dest_obj,
            starting_location=starting_location,
            preferred_transport=preferred_transport,
            weather_context=weather_context,
        )

        response_payload = {
            **itinerary,
            "generated_by": generated_by,
        }

        if data.get("save") and request.user.is_authenticated:
            trip = Trip.objects.create(
                user=request.user,
                destination=dest_obj,
                starting_location=starting_location,
                destination_text=dest_name,
                start_date=start_date,
                end_date=end_date,
                duration=duration,
                budget=budget,
                travelers=travelers,
                interests=interests,
                travel_style=travel_style,
                preferred_transport=preferred_transport,
                accommodation_preference=accommodation,
                itinerary=itinerary,
                estimated_cost=itinerary["estimated_total"],
                is_within_budget=itinerary["budget_comparison"]["within_budget"],
                generated_by=generated_by,
            )
            response_payload["trip_id"] = trip.id

        return Response(response_payload, status=status.HTTP_200_OK)


class TripListCreateView(generics.ListCreateAPIView):
    """List current user's saved trips (newest first) or save a new trip."""

    serializer_class = TripSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Trip.objects.filter(user=self.request.user).select_related("destination")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class TripDetailDeleteView(generics.RetrieveDestroyAPIView):
    """Retrieve or delete a single trip owned by the authenticated user (404 otherwise)."""

    serializer_class = TripSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Trip.objects.filter(user=self.request.user).select_related("destination")
