from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Business, Destination, Expense, Trip

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    access = serializers.CharField(read_only=True)
    refresh = serializers.CharField(read_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "access", "refresh")

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        from rest_framework_simplejwt.tokens import RefreshToken

        refresh = RefreshToken.for_user(user)
        user.access = str(refresh.access_token)
        user.refresh = str(refresh)
        return user


class DestinationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Destination
        fields = "__all__"


class BusinessSerializer(serializers.ModelSerializer):
    class Meta:
        model = Business
        fields = "__all__"


class TripSerializer(serializers.ModelSerializer):
    destination_name = serializers.CharField(source="destination.name", read_only=True)

    class Meta:
        model = Trip
        fields = (
            "id", "destination", "destination_name", "title", "origin", "budget",
            "days", "travelers", "interests", "transport", "accommodation",
            "itinerary", "estimated_cost", "created_at",
        )
        read_only_fields = ("id", "destination_name", "itinerary", "estimated_cost", "created_at")

    def validate_destination(self, value):
        if value is None:
            raise serializers.ValidationError("Choose a destination.")
        return value

    def validate(self, attrs):
        request = self.context.get("request")
        trip = self.instance
        if trip and request and trip.user_id != request.user.id:
            raise serializers.ValidationError("You cannot edit another traveler's trip.")
        return attrs


class ExpenseSerializer(serializers.ModelSerializer):
    trip_title = serializers.CharField(source="trip.title", read_only=True)

    class Meta:
        model = Expense
        fields = ("id", "trip", "trip_title", "category", "amount", "description", "spent_on", "created_at")
        read_only_fields = ("id", "trip_title", "created_at")

    def validate_trip(self, value):
        request = self.context.get("request")
        if value and request and value.user_id != request.user.id:
            raise serializers.ValidationError("Choose one of your own trips.")
        return value
