from math import asin, cos, radians, sin, sqrt


KNOWN_ORIGINS = {
    "ahmedabad": (23.0225, 72.5714),
    "amritsar": (31.6340, 74.8723),
    "bengaluru": (12.9716, 77.5946),
    "chandigarh": (30.7333, 76.7794),
    "chennai": (13.0827, 80.2707),
    "dehradun": (30.3165, 78.0322),
    "delhi": (28.6139, 77.2090),
    "guwahati": (26.1445, 91.7362),
    "hyderabad": (17.3850, 78.4867),
    "indore": (22.7196, 75.8577),
    "jaipur": (26.9124, 75.7873),
    "jalandhar": (31.3260, 75.5762),
    "kolkata": (22.5726, 88.3639),
    "lucknow": (26.8467, 80.9462),
    "ludhiana": (30.9010, 75.8573),
    "mumbai": (19.0760, 72.8777),
    "phagwara": (31.2240, 75.7690),
    "pune": (18.5204, 73.8567),
    "shimla": (31.1048, 77.1734),
}

MAX_DISTANCE_KM = 1800


def _distance_km(origin, destination):
    origin_latitude, origin_longitude = origin
    destination_latitude = float(destination.latitude)
    destination_longitude = float(destination.longitude)
    latitude_delta = radians(destination_latitude - origin_latitude)
    longitude_delta = radians(destination_longitude - origin_longitude)
    haversine = (
        sin(latitude_delta / 2) ** 2
        + cos(radians(origin_latitude))
        * cos(radians(destination_latitude))
        * sin(longitude_delta / 2) ** 2
    )
    return 6371 * 2 * asin(sqrt(haversine))


def _interest_score(destination, interests):
    if not interests:
        return 0.5
    tags = {str(tag).strip().casefold() for tag in [destination.category, *destination.best_for]}
    matches = sum(1 for interest in interests if interest.casefold() in tags)
    return matches / len(interests)


def recommend_destinations(starting_location, budget, days, interests, travelers=1, limit=5):
    from .models import Destination

    origin_name = starting_location.split(",", 1)[0].strip().casefold()
    origin = KNOWN_ORIGINS.get(origin_name)
    recommendations = []

    for destination in Destination.objects.all():
        estimated_cost = destination.starting_price * days * travelers
        distance = _distance_km(origin, destination) if origin else None
        interest_score = _interest_score(destination, interests)
        budget_score = min(1, budget / estimated_cost) if estimated_cost else 1
        distance_score = (
            max(0, 1 - distance / MAX_DISTANCE_KM)
            if distance is not None
            else 0.5
        )
        score = (
            interest_score * 0.5
            + budget_score * 0.3
            + distance_score * 0.2
        ) * 100

        reasons = []
        matched_interests = [
            interest
            for interest in interests
            if interest.casefold()
            in {str(tag).strip().casefold() for tag in [destination.category, *destination.best_for]}
        ]
        if matched_interests:
            reasons.append(f"Matches your interests: {', '.join(matched_interests)}")
        reasons.append(
            "Estimated within budget"
            if estimated_cost <= budget
            else "Estimated over budget"
        )
        if distance is not None:
            reasons.append(f"About {round(distance)} km away in a straight line")
        else:
            reasons.append("Distance estimate unavailable for this starting location")

        recommendations.append(
            {
                "id": destination.id,
                "name": destination.name,
                "state": destination.state,
                "category": destination.category,
                "description": destination.description,
                "image_url": destination.image_url,
                "rating": destination.rating,
                "starting_price": destination.starting_price,
                "estimated_cost": estimated_cost,
                "budget_status": "within" if estimated_cost <= budget else "over",
                "distance_km": round(distance) if distance is not None else None,
                "best_for": destination.best_for,
                "activities": destination.attractions,
                "best_seasons": destination.best_seasons,
                "score": round(score, 1),
                "reasons": reasons,
            }
        )

    recommendations.sort(
        key=lambda item: (
            item["budget_status"] != "within",
            -item["score"],
            item["estimated_cost"],
            -float(item["rating"]),
        )
    )
    return recommendations[:limit]
