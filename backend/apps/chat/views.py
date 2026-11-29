"""Views for the AI travel assistant chat endpoint."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.trips.models import Trip
from .models import ChatMessage
from .serializers import ChatRequestSerializer
from .services import generate_chat_response


class ChatView(APIView):
    """
    Public, rate-throttled travel assistant endpoint.
    Accepts optional trip_id (if owned by user) or itinerary JSON to revise plans.
    """

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "ai_chat"
    serializer_class = ChatRequestSerializer

    def post(self, request):
        serializer = ChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        message = data["message"]
        itinerary = data.get("itinerary")
        trip_id = data.get("trip_id")

        if trip_id is not None and not itinerary:
            if request.user.is_authenticated:
                trip = Trip.objects.filter(pk=trip_id, user=request.user).first()
                if trip and isinstance(trip.itinerary, dict):
                    itinerary = trip.itinerary

        result = generate_chat_response(
            message=message,
            history=data.get("history", []),
            itinerary=itinerary,
        )

        ChatMessage.objects.create(
            user=request.user if request.user.is_authenticated else None,
            message=message,
            response=result["reply"],
        )

        payload = {
            "reply": result["reply"],
            "generated_by": result["generated_by"],
        }
        if result.get("updated_itinerary") is not None:
            payload["updated_itinerary"] = result["updated_itinerary"]

        return Response(payload, status=status.HTTP_200_OK)
