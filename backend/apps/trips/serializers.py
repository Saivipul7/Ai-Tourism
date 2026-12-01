"""Serializers for trip generation, saving, listing, and detail views."""

from datetime import date

from rest_framework import serializers

from apps.destinations.models import Destination
from apps.destinations.serializers import DestinationSerializer
from .models import Trip
from .services.validators import ItineraryValidationError, parse_and_validate_itinerary

ALLOWED_INTERESTS = {
    "beaches",
    "mountains",
    "food",
    "nature",
    "adventure",
    "history",
    "culture",
    "religious",
    "shopping",
    "relaxation",
}


class TripGenerateSerializer(serializers.Serializer):
    """Validates user preferences for AI/fallback trip itinerary generation."""

    starting_location = serializers.CharField(required=False, allow_blank=True, max_length=160, default="")
    destination = serializers.JSONField(required=False, allow_null=True)
    destination_id = serializers.IntegerField(required=False, allow_null=True)
    destination_text = serializers.CharField(required=False, allow_blank=True, max_length=160)
    start_date = serializers.DateField(required=False, allow_null=True)
    end_date = serializers.DateField(required=False, allow_null=True)
    duration = serializers.IntegerField(min_value=1, max_value=30, required=False)
    budget = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=1)
    travelers = serializers.IntegerField(min_value=1, max_value=20, default=1)
    interests = serializers.ListField(
        child=serializers.CharField(max_length=32),
        required=False,
        default=list,
    )
    travel_style = serializers.ChoiceField(
        choices=[c[0] for c in Trip.TRAVEL_STYLE_CHOICES],
        default="standard",
    )
    preferred_transport = serializers.ChoiceField(
        choices=[c[0] for c in Trip.TRANSPORT_CHOICES],
        default="any",
        required=False,
    )
    accommodation_preference = serializers.ChoiceField(
        choices=[c[0] for c in Trip.ACCOMMODATION_CHOICES],
        default="any",
    )
    weather_context = serializers.CharField(required=False, allow_blank=True, max_length=500, default="")
    save = serializers.BooleanField(required=False, default=False)

    def validate_start_date(self, value):
        if value and value < date.today():
            raise serializers.ValidationError("Start date cannot be in the past.")
        return value

    def validate_interests(self, value):
        normalized = []
        invalid = []
        for item in value:
            clean = item.strip().lower()
            if not clean:
                continue
            if clean not in ALLOWED_INTERESTS:
                invalid.append(item)
            elif clean not in normalized:
                normalized.append(clean)
        if invalid:
            raise serializers.ValidationError(
                f"Unsupported interest(s): {', '.join(invalid)}. "
                f"Allowed: {', '.join(sorted(ALLOWED_INTERESTS))}."
            )
        return normalized

    def validate(self, attrs):
        dest_obj = None
        dest_text = (attrs.get("destination_text") or "").strip()
        dest_id = attrs.get("destination_id")
        raw_dest = attrs.get("destination")

        if raw_dest is not None:
            if isinstance(raw_dest, int) or (isinstance(raw_dest, str) and raw_dest.isdigit()):
                dest_id = int(raw_dest)
            elif isinstance(raw_dest, str) and raw_dest.strip():
                dest_text = raw_dest.strip()
            else:
                raise serializers.ValidationError(
                    {"destination": "Provide a valid destination ID or destination name."}
                )

        if dest_id is not None:
            dest_obj = Destination.objects.filter(pk=dest_id).first()
            if not dest_obj:
                raise serializers.ValidationError({"destination": "Destination not found."})
            dest_text = dest_obj.name
        elif not dest_text:
            raise serializers.ValidationError(
                {"destination": "Destination (ID or name) is required."}
            )

        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        duration = attrs.get("duration")

        if start_date and end_date:
            if end_date < start_date:
                raise serializers.ValidationError({"end_date": "End date cannot be before start date."})
            computed_days = (end_date - start_date).days + 1
            if computed_days < 1 or computed_days > 30:
                raise serializers.ValidationError(
                    {"end_date": "Trip duration between start and end date must be 1 to 30 days."}
                )
            if duration is None:
                duration = computed_days
        elif duration is None:
            raise serializers.ValidationError({"duration": "Duration is required when end_date is not set."})

        attrs["duration"] = duration
        attrs["destination_obj"] = dest_obj
        attrs["destination_name"] = dest_text
        return attrs


class TripSerializer(serializers.ModelSerializer):
    """Serializer for saving, listing, and viewing user trips."""

    destination_detail = DestinationSerializer(source="destination", read_only=True)
    budget = serializers.FloatField()
    estimated_cost = serializers.FloatField(required=False)

    class Meta:
        model = Trip
        fields = (
            "id",
            "destination",
            "destination_detail",
            "starting_location",
            "destination_text",
            "start_date",
            "end_date",
            "duration",
            "budget",
            "travelers",
            "interests",
            "travel_style",
            "preferred_transport",
            "accommodation_preference",
            "itinerary",
            "estimated_cost",
            "is_within_budget",
            "generated_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_start_date(self, value):
        if value and value < date.today():
            raise serializers.ValidationError("Start date cannot be in the past.")
        return value

    def validate_duration(self, value):
        if not 1 <= value <= 30:
            raise serializers.ValidationError("Duration must be between 1 and 30 days.")
        return value

    def validate_travelers(self, value):
        if not 1 <= value <= 20:
            raise serializers.ValidationError("Travelers must be between 1 and 20.")
        return value

    def validate_budget(self, value):
        if value <= 0:
            raise serializers.ValidationError("Budget must be greater than zero.")
        return value

    def validate_interests(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("Interests must be a list.")
        cleaned = [str(item).strip().lower() for item in value if str(item).strip()]
        invalid = [item for item in cleaned if item not in ALLOWED_INTERESTS]
        if invalid:
            raise serializers.ValidationError(f"Unsupported interest(s): {', '.join(invalid)}.")
        return cleaned

    def validate(self, attrs):
        dest = attrs.get("destination")
        dest_text = (attrs.get("destination_text") or "").strip()
        if not dest and not dest_text:
            raise serializers.ValidationError(
                {"destination": "Provide either a destination ID or destination_text."}
            )
        if dest and not dest_text:
            attrs["destination_text"] = dest.name

        itinerary = attrs.get("itinerary")
        if itinerary:
            duration = attrs.get("duration")
            dest_name = attrs.get("destination_text") or (dest.name if dest else "Trip")
            try:
                parse_and_validate_itinerary(itinerary, duration, dest_name)
            except ItineraryValidationError as exc:
                raise serializers.ValidationError({"itinerary": str(exc)}) from exc

            if "estimated_cost" not in attrs and "estimated_total" in itinerary:
                attrs["estimated_cost"] = itinerary["estimated_total"]
            if "is_within_budget" not in attrs and "budget_comparison" in itinerary:
                attrs["is_within_budget"] = bool(
                    itinerary["budget_comparison"].get("within_budget", True)
                )

        return attrs
