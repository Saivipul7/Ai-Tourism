"""Public read-only views for destination discovery."""

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny

from apps.accounts.permissions import IsAdminRole
from .models import Destination
from .serializers import DestinationSerializer


class DestinationViewSet(viewsets.ReadOnlyModelViewSet):
    """List and retrieve destinations with category, budget, and search filtering."""

    queryset = Destination.objects.all()
    serializer_class = DestinationSerializer
    permission_classes = [AllowAny]

    @extend_schema(
        parameters=[
            OpenApiParameter(name="category", type=str, description="Filter by category"),
            OpenApiParameter(name="region", type=str, description="Filter by state, region, or country"),
            OpenApiParameter(name="max_budget", type=float, description="Max daily per-person budget (INR)"),
            OpenApiParameter(name="search", type=str, description="Search by name, country, region, or description"),
            OpenApiParameter(name="sort", type=str, description="Sort: name, budget_asc, budget_desc, newest"),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        queryset = super().get_queryset()
        category = self.request.query_params.get("category")
        region = self.request.query_params.get("region")
        max_budget = self.request.query_params.get("max_budget")
        search = self.request.query_params.get("search")
        sort = (self.request.query_params.get("sort") or "").strip().lower()

        if category and category.lower() != "all":
            cat_aliases = {
                "mountains": "mountain",
                "beaches": "beach",
                "historical": "history",
                "wildlife": "nature",
            }
            normalized_cat = cat_aliases.get(category.strip().lower(), category.strip().lower())
            queryset = queryset.filter(category__iexact=normalized_cat)

        if region and region.strip():
            reg = region.strip()
            queryset = queryset.filter(Q(region__icontains=reg) | Q(country__icontains=reg))

        if max_budget not in (None, ""):
            try:
                budget_limit = float(max_budget)
            except ValueError as exc:
                raise ValidationError({"max_budget": "max_budget must be a valid number."}) from exc
            if budget_limit < 0:
                raise ValidationError({"max_budget": "max_budget must be zero or positive."})
            queryset = queryset.filter(estimated_budget__lte=budget_limit)

        if search:
            term = search.strip()
            queryset = queryset.filter(
                Q(name__icontains=term)
                | Q(country__icontains=term)
                | Q(region__icontains=term)
                | Q(description__icontains=term)
            )

        sort_map = {
            "name": "name",
            "budget_asc": "estimated_budget",
            "budget_desc": "-estimated_budget",
            "newest": "-created_at",
        }
        if sort in sort_map:
            queryset = queryset.order_by(sort_map[sort])

        return queryset


class AdminDestinationViewSet(viewsets.ModelViewSet):
    """Admin-only CRUD endpoint for managing destinations."""

    queryset = Destination.objects.all().order_by("name")
    serializer_class = DestinationSerializer
    permission_classes = [IsAdminRole]
