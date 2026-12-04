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
        budget_type = data.get("budget_type", "group")
        travelers = data["travelers"]
        adults = data["adults"]
        children = data["children"]
        travel_type = data.get("travel_type", "solo")
        interests = data["interests"]
        travel_style = data["travel_style"]
        preferred_transport = data.get("preferred_transport", "any")
        accommodation = data["accommodation_preference"]
        food_preference = data.get("food_preference", "any")
        travel_pace = data.get("travel_pace", "balanced")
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
            end_date=end_date.isoformat() if end_date else None,
            destination_obj=dest_obj,
            starting_location=starting_location,
            preferred_transport=preferred_transport,
            weather_context=weather_context,
            adults=adults,
            children=children,
            budget_type=budget_type,
            travel_type=travel_type,
            food_preference=food_preference,
            travel_pace=travel_pace,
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
                budget_type=budget_type,
                travelers=travelers,
                adults=adults,
                children=children,
                travel_type=travel_type,
                interests=interests,
                travel_style=travel_style,
                preferred_transport=preferred_transport,
                accommodation_preference=accommodation,
                food_preference=food_preference,
                travel_pace=travel_pace,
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


class TripDetailDeleteView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a single trip owned by the authenticated user (404 otherwise)."""

    serializer_class = TripSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Trip.objects.filter(user=self.request.user).select_related("destination")
