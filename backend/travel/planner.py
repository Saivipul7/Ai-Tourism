from decimal import Decimal


def build_itinerary(destination, days, travelers, budget, interests, transport, accommodation):
    attractions = destination.attractions or [destination.name]
    normalized_interests = {item.casefold() for item in interests}
    weighted = sorted(
        enumerate(attractions),
        key=lambda pair: (
            0 if any(word in pair[1].casefold() for word in normalized_interests) else 1,
            pair[0],
        ),
    )
    attractions = [item for _, item in weighted]

    daily = []
    for day in range(days):
        first = attractions[(day * 2) % len(attractions)]
        second = attractions[(day * 2 + 1) % len(attractions)]
        daily.append(
            {
                "day": day + 1,
                "title": f"Day {day + 1} · Discover {destination.name}",
                "activities": [
                    {"time": "09:00", "name": first, "type": "Explore"},
                    {"time": "13:00", "name": "Lunch at a local favourite", "type": "Food"},
                    {"time": "15:30", "name": second, "type": "Explore"},
                    {"time": "18:00", "name": "Sunset and a relaxed evening", "type": "Slow travel"},
                ],
            }
        )

    days_decimal = Decimal(days)
    travelers_decimal = Decimal(travelers)
    stay_rate = Decimal(1200 if accommodation == "Budget" else 2600 if accommodation == "Comfort" else 4800)
    transport_rate = Decimal(350 if transport == "Public transport" else 650 if transport == "Bike" else 1800)
    food_rate = Decimal(700)
    activity_rate = Decimal(350)
    cost = int((stay_rate + transport_rate + food_rate + activity_rate) * days_decimal * travelers_decimal)
    return {
        "destination": destination.name,
        "days": daily,
        "budget": budget,
        "estimated_cost": cost,
        "budget_status": "within" if cost <= budget else "over",
        "cost_breakdown": {
            "stay": int(stay_rate * days_decimal * travelers_decimal),
            "transport": int(transport_rate * days_decimal * travelers_decimal),
            "food": int(food_rate * days_decimal * travelers_decimal),
            "activities": int(activity_rate * days_decimal * travelers_decimal),
        },
        "assumptions": {
            "transport": transport,
            "accommodation": accommodation,
            "travelers": travelers,
            "interests": interests,
        },
        "is_estimate": True,
    }
