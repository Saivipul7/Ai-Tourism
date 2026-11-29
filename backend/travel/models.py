from django.conf import settings
from django.db import models


class Destination(models.Model):
    name = models.CharField(max_length=120, unique=True)
    state = models.CharField(max_length=80)
    description = models.TextField()
    category = models.CharField(max_length=60)
    image_url = models.URLField(blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=4.5)
    starting_price = models.PositiveIntegerField(default=1500)
    best_for = models.JSONField(default=list, blank=True)
    attractions = models.JSONField(default=list, blank=True)
    best_seasons = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name}, {self.state}"


class Business(models.Model):
    name = models.CharField(max_length=160)
    city = models.CharField(max_length=100)
    category = models.CharField(max_length=60)
    description = models.TextField()
    price_label = models.CharField(max_length=40, blank=True)
    image_url = models.URLField(blank=True)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=4.5)
    verified = models.BooleanField(default=False)

    class Meta:
        ordering = ["-verified", "-rating", "name"]

    def __str__(self):
        return self.name


class Trip(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="trips")
    destination = models.ForeignKey(
        Destination, on_delete=models.SET_NULL, null=True, related_name="trips"
    )
    title = models.CharField(max_length=160)
    origin = models.CharField(max_length=120, blank=True)
    budget = models.PositiveIntegerField()
    days = models.PositiveSmallIntegerField()
    travelers = models.PositiveSmallIntegerField(default=1)
    interests = models.JSONField(default=list, blank=True)
    transport = models.CharField(max_length=60, blank=True)
    accommodation = models.CharField(max_length=60, blank=True)
    itinerary = models.JSONField(default=list, blank=True)
    estimated_cost = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class Expense(models.Model):
    CATEGORIES = [
        ("transport", "Transport"),
        ("stay", "Stay"),
        ("food", "Food"),
        ("activities", "Activities"),
        ("other", "Other"),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="expenses")
    trip = models.ForeignKey(
        Trip, on_delete=models.CASCADE, null=True, blank=True, related_name="expenses"
    )
    category = models.CharField(max_length=20, choices=CATEGORIES)
    amount = models.PositiveIntegerField()
    description = models.CharField(max_length=180)
    spent_on = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-spent_on", "-created_at"]

    def __str__(self):
        return f"{self.description} (₹{self.amount})"
