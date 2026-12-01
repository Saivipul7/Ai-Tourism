"""URL routes for business listing endpoints."""

from django.urls import path

from .views import (
    OwnerBusinessDetailView,
    OwnerBusinessListCreateView,
    OwnerBusinessSubmitView,
    PublicBusinessListView,
)

urlpatterns = [
    path("public/", PublicBusinessListView.as_view(), name="businesses-public"),
    path("mine/", OwnerBusinessListCreateView.as_view(), name="businesses-mine"),
    path("mine/<int:pk>/", OwnerBusinessDetailView.as_view(), name="businesses-mine-detail"),
    path("mine/<int:pk>/submit/", OwnerBusinessSubmitView.as_view(), name="businesses-mine-submit"),
]
