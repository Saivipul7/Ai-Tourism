from django.contrib import admin

from .models import Trip


@admin.register(Trip)
class TripAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "destination_text", "duration", "budget", "estimated_cost", "generated_by", "created_at")
    list_filter = ("generated_by", "travel_style", "is_within_budget")
    search_fields = ("destination_text", "user__username")
