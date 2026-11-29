from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BusinessViewSet,
    DestinationViewSet,
    ExpenseViewSet,
    TripViewSet,
    chat,
    destination_recommendations,
    expense_summary,
    health,
    plan_trip,
)

router = DefaultRouter()
router.register("destinations", DestinationViewSet, basename="destination")
router.register("businesses", BusinessViewSet, basename="business")
router.register("trips", TripViewSet, basename="trip")
router.register("expenses", ExpenseViewSet, basename="expense")

urlpatterns = [
    path("destinations/recommendations/", destination_recommendations, name="destination-recommendations"),
    path("", include(router.urls)),
    path("health/", health, name="health"),
    path("ai/plan-trip/", plan_trip, name="plan-trip"),
    path("ai/chat/", chat, name="chat"),
    path("expenses/summary/", expense_summary, name="expense-summary"),
]
