"""URL routes for trip generation and saved trips CRUD."""

from django.urls import path

from .views import TripDetailDeleteView, TripGenerateView, TripListCreateView

urlpatterns = [
    path("generate/", TripGenerateView.as_view(), name="trip-generate"),
    path("", TripListCreateView.as_view(), name="trip-list-create"),
    path("<int:pk>/", TripDetailDeleteView.as_view(), name="trip-detail-delete"),
]
