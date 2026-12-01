"""Destination model for curated and demo travel locations."""

from django.db import models


class Destination(models.Model):
    """Represents a travel destination with estimated daily budget and metadata."""

    CATEGORY_CHOICES = [
        ("beach", "Beach"),
        ("mountain", "Mountain"),
        ("nature", "Nature"),
        ("history", "History"),
        ("culture", "Culture"),
        ("adventure", "Adventure"),
        ("religious", "Religious"),
        ("food", "Food"),
        ("city", "City"),
        ("relaxation", "Relaxation"),
    ]

    name = models.CharField(max_length=120, unique=True)
    country = models.CharField(max_length=80)
    region = models.CharField(max_length=100)
    description = models.TextField()
    image_url = models.URLField(blank=True)
    estimated_budget = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        help_text="Approximate daily budget per person in INR.",
    )
    best_season = models.CharField(max_length=120)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    attractions = models.JSONField(default=list, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_demo_data = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name}, {self.country}"
