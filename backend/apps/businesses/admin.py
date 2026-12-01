from django.contrib import admin

from .models import BusinessListing


@admin.register(BusinessListing)
class BusinessListingAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "city", "owner", "status", "updated_at")
    list_filter = ("status", "category")
    search_fields = ("name", "city", "state", "owner__username")
