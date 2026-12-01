"""Serializers for BusinessListing owner management, public discovery, and admin moderation."""

import os

from rest_framework import serializers

from apps.destinations.serializers import DestinationSerializer
from .models import BusinessListing

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


class BusinessListingSerializer(serializers.ModelSerializer):
    """Serializer for business listings with owner, destination summary, and image URL resolution."""

    owner_username = serializers.CharField(source="owner.username", read_only=True)
    destination_detail = DestinationSerializer(source="destination", read_only=True)
    display_image_url = serializers.SerializerMethodField()

    class Meta:
        model = BusinessListing
        fields = (
            "id",
            "owner",
            "owner_username",
            "destination",
            "destination_detail",
            "name",
            "category",
            "description",
            "address",
            "city",
            "state",
            "phone",
            "email",
            "website",
            "image_url",
            "image_file",
            "display_image_url",
            "price_range",
            "latitude",
            "longitude",
            "status",
            "admin_notes",
            "reviewed_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "owner",
            "owner_username",
            "admin_notes",
            "reviewed_at",
            "created_at",
            "updated_at",
        )

    def get_display_image_url(self, obj):
        if obj.image_file:
            request = self.context.get("request")
            url = obj.image_file.url
            return request.build_absolute_uri(url) if request else url
        return obj.image_url or ""

    def validate_image_file(self, value):
        if not value:
            return value
        ext = os.path.splitext(value.name)[1].lower()
        if ext not in ALLOWED_IMAGE_EXTENSIONS:
            raise serializers.ValidationError(
                "Unsupported image format. Allowed: .jpg, .jpeg, .png, .webp."
            )
        if value.size > MAX_IMAGE_BYTES:
            raise serializers.ValidationError("Image file size cannot exceed 5 MB.")
        return value

    def validate_status(self, value):
        # Owners can only set draft or pending; approval/rejection is admin-only.
        if value not in ("draft", "pending"):
            raise serializers.ValidationError("Listings can only be saved as draft or submitted for approval (pending).")
        return value


class BusinessModerationSerializer(serializers.Serializer):
    """Validates admin approval or rejection decisions."""

    action = serializers.ChoiceField(choices=["approve", "reject"])
    admin_notes = serializers.CharField(required=False, allow_blank=True, max_length=1000, default="")
