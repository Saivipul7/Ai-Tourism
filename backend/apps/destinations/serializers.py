"""Serializers for Destination discovery endpoints."""

from rest_framework import serializers

from .models import Destination


class DestinationSerializer(serializers.ModelSerializer):
    """Read-only serializer for destination details."""

    estimated_budget = serializers.FloatField()

    class Meta:
        model = Destination
        fields = (
            "id",
            "name",
            "country",
            "region",
            "description",
            "image_url",
            "estimated_budget",
            "best_season",
            "category",
            "attractions",
            "latitude",
            "longitude",
            "is_demo_data",
            "created_at",
        )
