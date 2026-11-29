from django.contrib import admin

from .models import Destination


@admin.register(Destination)
class DestinationAdmin(admin.ModelAdmin):
    list_display = ("name", "country", "region", "category", "estimated_budget", "is_demo_data")
    list_filter = ("category", "country", "is_demo_data")
    search_fields = ("name", "country", "region")
