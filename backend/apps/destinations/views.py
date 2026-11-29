"""Public read-only views for destination discovery."""

from django.db.models import Q
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny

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
            OpenApiParameter(name="max_budget", type=float, description="Max daily per-person budget (INR)"),
            OpenApiParameter(name="search", type=str, description="Search by name, country, region, or description"),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def get_queryset(self):
        queryset = super().get_queryset()
        category = self.request.query_params.get("category")
        max_budget = self.request.query_params.get("max_budget")
        search = self.request.query_params.get("search")

        if category and category.lower() != "all":
            queryset = queryset.filter(category__iexact=category.strip())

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

        return queryset
