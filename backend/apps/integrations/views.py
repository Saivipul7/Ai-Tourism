"""Public API endpoints for weather, geocoding, nearby OSM places, and currency rates."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .services import (
    geocode_place,
    get_exchange_rates,
    get_nearby_places,
    get_weather_forecast,
    reverse_geocode,
)


class GeocodeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        q = request.query_params.get("q", "")
        result = geocode_place(q)
        return Response(result, status=status.HTTP_200_OK)


class ReverseGeocodeView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            lat = float(request.query_params.get("lat", ""))
            lon = float(request.query_params.get("lon", ""))
        except ValueError:
            return Response(
                {"error": True, "message": "Valid numeric lat and lon query parameters are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not (-90 <= lat <= 90 and -180 <= lon <= 180):
            return Response(
                {"error": True, "message": "Coordinates are out of valid range."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = reverse_geocode(lat, lon)
        return Response(result, status=status.HTTP_200_OK)


class WeatherView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        lat_raw = request.query_params.get("lat")
        lon_raw = request.query_params.get("lon")
        destination = request.query_params.get("destination")
        start_date = request.query_params.get("start_date")
        end_date = request.query_params.get("end_date")

        lat = lon = None
        if lat_raw not in (None, "") and lon_raw not in (None, ""):
            try:
                lat = float(lat_raw)
                lon = float(lon_raw)
            except ValueError:
                return Response(
                    {"error": True, "message": "lat and lon must be numeric."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        result = get_weather_forecast(
            lat=lat,
            lon=lon,
            destination_name=destination,
            start_date=start_date,
            end_date=end_date,
        )
        return Response(result, status=status.HTTP_200_OK)


class NearbyPlacesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            lat = float(request.query_params.get("lat", ""))
            lon = float(request.query_params.get("lon", ""))
        except ValueError:
            return Response(
                {"error": True, "message": "Valid numeric lat and lon are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        category = request.query_params.get("category", "safety")
        try:
            radius = int(request.query_params.get("radius", 3000))
        except ValueError:
            radius = 3000

        result = get_nearby_places(lat=lat, lon=lon, category=category, radius=radius)
        return Response(result, status=status.HTTP_200_OK)


class ExchangeRatesView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        result = get_exchange_rates()
        return Response(result, status=status.HTTP_200_OK)
