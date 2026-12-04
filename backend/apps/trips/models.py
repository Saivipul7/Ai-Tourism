"""Trip model for storing user-generated and saved travel itineraries."""

from django.conf import settings
from django.db import models

from apps.destinations.models import Destination


class Trip(models.Model):
    """Stores a user's personalized trip preferences and generated itinerary."""

    TRAVEL_STYLE_CHOICES = [
        ("budget", "Budget"),
        ("standard", "Standard"),
        ("luxury", "Luxury"),
        ("backpacker", "Backpacker"),
        ("family", "Family"),
        ("relaxed", "Relaxed"),
        ("adventure", "Adventure"),
    ]

    ACCOMMODATION_CHOICES = [
        ("budget", "Budget"),
        ("standard", "Standard"),
        ("premium", "Premium"),
        ("hostel", "Hostel"),
        ("budget_hotel", "Budget Hotel"),
        ("hotel", "Hotel"),
        ("resort", "Resort"),
        ("homestay", "Homestay"),
        ("any", "Any"),
    ]

    GENERATED_BY_CHOICES = [
        ("ai", "AI"),
        ("fallback", "Fallback"),
    ]

    TRANSPORT_CHOICES = [
        ("any", "Any"),
        ("flexible", "Flexible"),
        ("flight", "Flight"),
        ("train", "Train"),
        ("bus", "Bus"),
        ("car", "Car / Cab"),
        ("public_transit", "Public Transit"),
    ]

    BUDGET_TYPE_CHOICES = [
        ("group", "Entire Group"),
        ("per_person", "Per Person"),
    ]

    TRAVEL_TYPE_CHOICES = [
        ("solo", "Solo"),
        ("couple", "Couple"),
        ("family", "Family"),
        ("friends", "Friends"),
        ("business", "Business"),
    ]

    FOOD_PREFERENCE_CHOICES = [
        ("any", "Any"),
        ("vegetarian", "Vegetarian"),
        ("vegan", "Vegan"),
        ("non_vegetarian", "Non-Vegetarian"),
        ("local", "Local Cuisine"),
        ("budget_street", "Budget Street Food"),
        ("halal", "Halal"),
        ("jain", "Jain"),
    ]

    TRAVEL_PACE_CHOICES = [
        ("relaxed", "Relaxed"),
        ("balanced", "Balanced"),
        ("packed", "Packed"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="trips",
    )
    destination = models.ForeignKey(
        Destination,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="trips",
    )
    starting_location = models.CharField(max_length=160, blank=True, default="")
    destination_text = models.CharField(max_length=160, blank=True)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    duration = models.PositiveSmallIntegerField()
    budget = models.DecimalField(max_digits=12, decimal_places=2)
    budget_type = models.CharField(max_length=16, choices=BUDGET_TYPE_CHOICES, default="group")
    travelers = models.PositiveSmallIntegerField(default=1)
    adults = models.PositiveSmallIntegerField(default=1)
    children = models.PositiveSmallIntegerField(default=0)
    travel_type = models.CharField(max_length=20, choices=TRAVEL_TYPE_CHOICES, default="solo")
    interests = models.JSONField(default=list, blank=True)
    travel_style = models.CharField(max_length=20, choices=TRAVEL_STYLE_CHOICES, default="standard")
    preferred_transport = models.CharField(
        max_length=20, choices=TRANSPORT_CHOICES, default="any"
    )
    accommodation_preference = models.CharField(
        max_length=20, choices=ACCOMMODATION_CHOICES, default="any"
    )
    food_preference = models.CharField(
        max_length=32, choices=FOOD_PREFERENCE_CHOICES, default="any"
    )
    travel_pace = models.CharField(
        max_length=16, choices=TRAVEL_PACE_CHOICES, default="balanced"
    )
    itinerary = models.JSONField(default=dict, blank=True)
    estimated_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_within_budget = models.BooleanField(default=True)
    generated_by = models.CharField(max_length=16, choices=GENERATED_BY_CHOICES, default="fallback")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        dest_label = self.destination.name if self.destination else self.destination_text
        return f"{dest_label} ({self.duration}d) - {self.user.username}"
