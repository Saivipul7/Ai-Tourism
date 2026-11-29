"""Serializers for the travel assistant chat endpoint."""

from rest_framework import serializers


class ChatHistoryItemSerializer(serializers.Serializer):
    """Single message turn in optional conversation history."""

    role = serializers.ChoiceField(choices=["user", "assistant"])
    content = serializers.CharField(max_length=1000)


class ChatRequestSerializer(serializers.Serializer):
    """Validates incoming chat messages and optional trip/itinerary context."""

    message = serializers.CharField(min_length=1, max_length=1000, trim_whitespace=True)
    trip_id = serializers.IntegerField(required=False, allow_null=True)
    itinerary = serializers.DictField(required=False, allow_null=True)
    history = ChatHistoryItemSerializer(many=True, required=False, default=list)
