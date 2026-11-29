from datetime import date

from django.db.models import Sum
from rest_framework import generics, status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .ai import AIProviderError, generate_chat_reply
from .models import Business, Destination, Expense, Trip
from .planner import build_itinerary
from .recommendations import recommend_destinations
from .serializers import (
    BusinessSerializer,
    DestinationSerializer,
    ExpenseSerializer,
    RegisterSerializer,
    TripSerializer,
)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                },
                "access": user.access,
                "refresh": user.refresh,
            },
            status=status.HTTP_201_CREATED,
        )


class DestinationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Destination.objects.all()
    serializer_class = DestinationSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()
        category = self.request.query_params.get("category")
        search = self.request.query_params.get("search")
        if category and category.lower() != "all":
            queryset = queryset.filter(category__iexact=category)
        if search:
            queryset = queryset.filter(name__icontains=search) | queryset.filter(state__icontains=search)
        return queryset


class BusinessViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Business.objects.all()
    serializer_class = BusinessSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        queryset = super().get_queryset()
        category = self.request.query_params.get("category")
        if category and category.lower() != "all":
            queryset = queryset.filter(category__iexact=category)
        return queryset


@api_view(["GET"])
@permission_classes([AllowAny])
def destination_recommendations(request):
    starting_location = str(request.query_params.get("starting_location", "")).strip()
    if not starting_location or len(starting_location) > 120:
        raise ValidationError({"starting_location": "Enter a starting location (up to 120 characters)."})
    try:
        budget = int(request.query_params.get("budget", ""))
        days = int(request.query_params.get("days", ""))
        travelers = int(request.query_params.get("travelers", 1))
    except (TypeError, ValueError):
        raise ValidationError({"detail": "Budget, duration, and travelers must be valid numbers."})
    if budget < 1:
        raise ValidationError({"budget": "Enter a budget greater than zero."})
    if not 1 <= days <= 14:
        raise ValidationError({"days": "Choose between 1 and 14 days."})
    if not 1 <= travelers <= 20:
        raise ValidationError({"travelers": "Choose between 1 and 20 travelers."})

    interests = [
        interest.strip()
        for value in request.query_params.getlist("interests")
        for interest in value.split(",")
        if interest.strip()
    ]
    if len(interests) > 12 or any(len(interest) > 40 for interest in interests):
        raise ValidationError({"interests": "Choose up to 12 interests, each no longer than 40 characters."})

    return Response(
        {
            "recommendations": recommend_destinations(
                starting_location=starting_location,
                budget=budget,
                days=days,
                interests=interests,
                travelers=travelers,
            ),
            "criteria": {
                "starting_location": starting_location,
                "budget": budget,
                "days": days,
                "travelers": travelers,
                "interests": interests,
            },
            "weather_available": False,
        }
    )


class TripViewSet(viewsets.ModelViewSet):
    serializer_class = TripSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Trip.objects.filter(user=self.request.user).select_related("destination")

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Expense.objects.filter(user=self.request.user).select_related("trip")
        trip_id = self.request.query_params.get("trip")
        if trip_id:
            try:
                trip_id = int(trip_id)
            except ValueError as error:
                raise ValidationError({"trip": "Trip ID must be a number."}) from error
            queryset = queryset.filter(trip_id=trip_id)
        return queryset

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@api_view(["POST"])
@permission_classes([AllowAny])
def plan_trip(request):
    serializer = _validate_plan_request(request.data)
    if isinstance(serializer, Response):
        return serializer

    destination = serializer["destination"]
    plan = build_itinerary(
        destination=destination,
        days=serializer["days"],
        travelers=serializer["travelers"],
        budget=serializer["budget"],
        interests=serializer["interests"],
        transport=serializer["transport"],
        accommodation=serializer["accommodation"],
    )
    if request.user.is_authenticated and request.data.get("save"):
        trip = Trip.objects.create(
            user=request.user,
            destination=destination,
            title=f"{destination.name} getaway",
            origin=serializer["origin"],
            budget=serializer["budget"],
            days=serializer["days"],
            travelers=serializer["travelers"],
            interests=serializer["interests"],
            transport=serializer["transport"],
            accommodation=serializer["accommodation"],
            itinerary=plan["days"],
            estimated_cost=plan["estimated_cost"],
        )
        plan["trip_id"] = trip.id
    return Response(plan)


def _validate_plan_request(data):
    try:
        destination_id = int(data.get("destination_id"))
        days = int(data.get("days", 3))
        travelers = int(data.get("travelers", 1))
        budget = int(data.get("budget", 0))
    except (TypeError, ValueError):
        raise ValidationError({"detail": "Destination, duration, travelers, and budget must be valid numbers."})
    if not 1 <= days <= 14:
        raise ValidationError({"days": "Choose between 1 and 14 days."})
    if not 1 <= travelers <= 20:
        raise ValidationError({"travelers": "Choose between 1 and 20 travelers."})
    if budget < 1:
        raise ValidationError({"budget": "Enter a budget greater than zero."})
    try:
        destination = Destination.objects.get(pk=destination_id)
    except Destination.DoesNotExist:
        raise ValidationError({"destination_id": "Choose a destination from the list."})
    interests = data.get("interests", [])
    if not isinstance(interests, list) or not all(isinstance(item, str) for item in interests):
        raise ValidationError({"interests": "Interests must be a list of labels."})
    allowed_transport = {"Public transport", "Bike", "Car"}
    allowed_stay = {"Budget", "Comfort", "Premium"}
    transport = data.get("transport", "Public transport")
    accommodation = data.get("accommodation", "Budget")
    if transport not in allowed_transport:
        raise ValidationError({"transport": "Choose Public transport, Bike, or Car."})
    if accommodation not in allowed_stay:
        raise ValidationError({"accommodation": "Choose Budget, Comfort, or Premium."})
    return {
        "destination": destination,
        "days": days,
        "travelers": travelers,
        "budget": budget,
        "interests": interests,
        "origin": str(data.get("origin", ""))[:120],
        "transport": transport,
        "accommodation": accommodation,
    }


@api_view(["POST"])
@permission_classes([AllowAny])
def chat(request):
    message = str(request.data.get("message", "")).strip()
    if not message:
        return Response({"detail": "Type a travel question to get started."}, status=400)
    try:
        ai_reply = generate_chat_reply(message)
    except AIProviderError as error:
        return Response({"detail": str(error)}, status=502)
    if ai_reply:
        return Response({"reply": ai_reply, "is_estimate": True})
    question = message.casefold()
    if "pack" in question:
        answer = "Pack light layers, comfortable walking shoes, personal medicines, a reusable water bottle, sun protection, and copies of your travel documents. Check the local forecast before you leave."
    elif "budget" in question or "cost" in question or "cheap" in question:
        answer = "To keep costs down, travel by public transport, choose locally owned stays, eat at neighbourhood restaurants, and reserve some budget for unexpected expenses. Planner prices are estimates, not live quotes."
    elif "safe" in question or "emergency" in question:
        answer = "Share your itinerary with someone you trust, save local emergency contacts before travelling, and check official travel advisories. For an emergency in India, call 112."
    else:
        answer = "I can help with packing, budget-friendly travel, and practical trip planning. Try the Smart Planner for a day-by-day itinerary, and check local guidance for time-sensitive details."
    return Response({"reply": answer, "is_estimate": True})


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def expense_summary(request):
    expenses = Expense.objects.filter(user=request.user)
    trip_id = request.query_params.get("trip")
    if trip_id:
        try:
            trip_id = int(trip_id)
        except ValueError:
            return Response({"trip": "Trip ID must be a number."}, status=400)
        expenses = expenses.filter(trip_id=trip_id)
    totals = expenses.values("category").annotate(total=Sum("amount"))
    spent = sum(row["total"] or 0 for row in totals)
    trip = None
    if trip_id:
        trip = Trip.objects.filter(pk=trip_id, user=request.user).first()
        if not trip:
            return Response({"detail": "Trip not found."}, status=404)
    return Response(
        {
            "spent": spent,
            "budget": trip.budget if trip else None,
            "remaining": max(0, trip.budget - spent) if trip else None,
            "by_category": {row["category"]: row["total"] for row in totals},
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok", "date": date.today().isoformat()})
