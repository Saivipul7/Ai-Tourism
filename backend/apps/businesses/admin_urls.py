"""URL routes for Admin Console APIs (stats, users, listings, destinations)."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts.views import AdminUserDetailView, AdminUserListView
from apps.destinations.views import AdminDestinationViewSet
from .views import (
    AdminBusinessDetailView,
    AdminBusinessListView,
    AdminBusinessModerateView,
    AdminStatsView,
    AdminTripListView,
)

router = DefaultRouter()
router.register("destinations", AdminDestinationViewSet, basename="admin-destinations")

urlpatterns = [
    path("stats/", AdminStatsView.as_view(), name="admin-stats"),
    path("users/", AdminUserListView.as_view(), name="admin-users"),
    path("users/<int:pk>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
    path("listings/", AdminBusinessListView.as_view(), name="admin-listings"),
    path("listings/<int:pk>/", AdminBusinessDetailView.as_view(), name="admin-listing-detail"),
    path("listings/<int:pk>/moderate/", AdminBusinessModerateView.as_view(), name="admin-listing-moderate"),
    path("trips/", AdminTripListView.as_view(), name="admin-trips"),
    path("", include(router.urls)),
]
