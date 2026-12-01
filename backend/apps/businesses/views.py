"""Views for public business listings, Business Owner CRUD, and Admin moderation/stats."""

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, serializers, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import get_effective_role
from apps.accounts.permissions import IsAdminRole, IsBusinessOwnerOrAdmin
from apps.destinations.models import Destination
from apps.trips.models import Trip
from .models import BusinessListing
from .serializers import BusinessListingSerializer, BusinessModerationSerializer

User = get_user_model()


class PublicBusinessListView(generics.ListAPIView):
    """Public read-only list of admin-approved tourism businesses."""

    permission_classes = [AllowAny]
    serializer_class = BusinessListingSerializer

    def get_queryset(self):
        qs = BusinessListing.objects.filter(status="approved").select_related("destination", "owner")
        destination_id = self.request.query_params.get("destination")
        category = self.request.query_params.get("category")
        city = self.request.query_params.get("city")

        if destination_id and destination_id.isdigit():
            qs = qs.filter(destination_id=int(destination_id))
        if category:
            qs = qs.filter(category__iexact=category.strip())
        if city:
            c = city.strip()
            qs = qs.filter(Q(city__icontains=c) | Q(state__icontains=c))
        return qs


class OwnerBusinessListCreateView(generics.ListCreateAPIView):
    """Business Owner endpoint to list own listings and create a new listing."""

    permission_classes = [IsBusinessOwnerOrAdmin]
    serializer_class = BusinessListingSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return BusinessListing.objects.filter(owner=self.request.user).select_related(
            "destination", "owner"
        )

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class OwnerBusinessDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Business Owner endpoint to view, edit, or delete their own listing only."""

    permission_classes = [IsBusinessOwnerOrAdmin]
    serializer_class = BusinessListingSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        return BusinessListing.objects.filter(owner=self.request.user).select_related(
            "destination", "owner"
        )


class OwnerBusinessSubmitView(APIView):
    """Submit an owner's draft or rejected listing for admin approval."""

    permission_classes = [IsBusinessOwnerOrAdmin]

    def post(self, request, pk):
        listing = BusinessListing.objects.filter(pk=pk, owner=request.user).first()
        if not listing:
            return Response({"detail": "Listing not found."}, status=status.HTTP_404_NOT_FOUND)
        listing.status = "pending"
        listing.admin_notes = ""
        listing.save(update_fields=["status", "admin_notes", "updated_at"])
        return Response(
            BusinessListingSerializer(listing, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class AdminBusinessListView(generics.ListAPIView):
    """Admin-only list of all business listings for moderation."""

    permission_classes = [IsAdminRole]
    serializer_class = BusinessListingSerializer

    def get_queryset(self):
        qs = BusinessListing.objects.select_related("destination", "owner").all()
        status_filter = self.request.query_params.get("status")
        if status_filter and status_filter != "all":
            qs = qs.filter(status__iexact=status_filter.strip())
        return qs


class AdminBusinessModerateView(APIView):
    """Admin-only endpoint to approve or reject a business listing."""

    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        listing = BusinessListing.objects.filter(pk=pk).first()
        if not listing:
            return Response({"detail": "Listing not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = BusinessModerationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]
        notes = serializer.validated_data.get("admin_notes", "").strip()

        listing.status = "approved" if action == "approve" else "rejected"
        listing.admin_notes = notes
        listing.reviewed_by = request.user
        listing.reviewed_at = timezone.now()
        listing.save(update_fields=["status", "admin_notes", "reviewed_by", "reviewed_at", "updated_at"])

        return Response(
            BusinessListingSerializer(listing, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class AdminBusinessDetailView(generics.RetrieveDestroyAPIView):
    """Admin-only endpoint to inspect or delete any business listing."""

    permission_classes = [IsAdminRole]
    serializer_class = BusinessListingSerializer
    queryset = BusinessListing.objects.select_related("destination", "owner").all()


class AdminTripSerializer(serializers.ModelSerializer):
    """Read-only trip summary for Admin monitoring."""

    owner_username = serializers.CharField(source="user.username", read_only=True)
    destination_name = serializers.SerializerMethodField()
    budget = serializers.FloatField()
    estimated_cost = serializers.FloatField()

    class Meta:
        model = Trip
        fields = (
            "id",
            "owner_username",
            "destination_name",
            "start_date",
            "duration",
            "travelers",
            "budget",
            "estimated_cost",
            "is_within_budget",
            "generated_by",
            "created_at",
        )

    def get_destination_name(self, obj):
        return obj.destination.name if obj.destination else obj.destination_text


class AdminTripListView(generics.ListAPIView):
    """Admin-only read-only list of saved trips across the platform."""

    permission_classes = [IsAdminRole]
    serializer_class = AdminTripSerializer
    queryset = Trip.objects.select_related("destination", "user").order_by("-created_at")


class AdminStatsView(APIView):
    """Admin-only summary statistics calculated directly from database records."""

    permission_classes = [IsAdminRole]

    def get(self, request):
        users = User.objects.select_related("profile").all()
        tourists_count = 0
        owners_count = 0
        admins_count = 0
        for u in users:
            role = get_effective_role(u)
            if role == "admin":
                admins_count += 1
            elif role == "business_owner":
                owners_count += 1
            else:
                tourists_count += 1

        return Response(
            {
                "users_total": users.count(),
                "tourists_count": tourists_count,
                "business_owners_count": owners_count,
                "admins_count": admins_count,
                "destinations_total": Destination.objects.count(),
                "trips_total": Trip.objects.count(),
                "listings_total": BusinessListing.objects.count(),
                "listings_pending": BusinessListing.objects.filter(status="pending").count(),
                "listings_approved": BusinessListing.objects.filter(status="approved").count(),
                "listings_rejected": BusinessListing.objects.filter(status="rejected").count(),
            },
            status=status.HTTP_200_OK,
        )
