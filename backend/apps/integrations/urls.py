"""URL routes for external service integrations."""

from django.urls import path

from .views import (
    ExchangeRatesView,
    GeocodeView,
    NearbyPlacesView,
    ReverseGeocodeView,
    WeatherView,
)

urlpatterns = [
    path("geocode/", GeocodeView.as_view(), name="services-geocode"),
    path("reverse-geocode/", ReverseGeocodeView.as_view(), name="services-reverse-geocode"),
    path("weather/", WeatherView.as_view(), name="services-weather"),
    path("nearby/", NearbyPlacesView.as_view(), name="services-nearby"),
    path("exchange-rates/", ExchangeRatesView.as_view(), name="services-exchange-rates"),
]
