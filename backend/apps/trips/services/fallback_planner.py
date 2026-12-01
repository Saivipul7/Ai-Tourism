"""Deterministic, template-based fallback itinerary generator."""

from .budget import STYLE_MULTIPLIERS, reconcile_budget
from .validators import DISCLAIMER_TEXT

INTEREST_ACTIVITY_TEMPLATES = {
    "beaches": [
        ("Sunrise Beach Walk", "Stroll along the shoreline and enjoy quiet morning coastal views.", 0),
        ("Coastal Lagoon & Water Sports", "Try beginner-friendly kayaking, paddleboarding, or beachside lounging.", 950),
        ("Sunset Shore & Promenade", "Unwind by the water during golden hour with local snacks nearby.", 250),
    ],
    "food": [
        ("Morning Local Market Tasting", "Sample regional breakfast specialties and fresh seasonal produce.", 450),
        ("Heritage Culinary Walk", "Explore iconic eateries and traditional spice or street-food stalls.", 700),
        ("Evening Rooftop or Neighborhood Dinner", "Enjoy a curated regional dinner at a popular local spot.", 900),
    ],
    "nature": [
        ("Botanical & Scenic Trail", "Walk through shaded trails, viewpoints, and local flora.", 300),
        ("Lake or Waterfall Excursion", "Spend the afternoon near natural water bodies and scenic lookouts.", 600),
        ("Golden Hour Nature Overlook", "Catch panoramic sunset views from an accessible ridge or park.", 200),
    ],
    "adventure": [
        ("Guided Outdoor Trek or Cycling", "Active morning excursion tailored to local terrain and weather.", 1100),
        ("River or Ridge Adventure Session", "Try an exciting outdoor activity with certified local operators.", 1600),
        ("Campfire & Basecamp Stargazing", "Relaxed evening debrief with warm drinks and open skies.", 350),
    ],
    "history": [
        ("Heritage Fort or Old Quarter Tour", "Explore historic architecture, courtyards, and local stories.", 500),
        ("City Museum & Archives", "Discover regional artifacts, art, and cultural history indoors.", 400),
        ("Illuminated Monument Walk", "See historic landmarks lit up in the evening from public plazas.", 200),
    ],
    "culture": [
        ("Artisan Quarter & Craft Studio", "Observe traditional local crafts, textiles, or pottery workshops.", 450),
        ("Cultural Heritage Precinct", "Visit temples, galleries, or community squares at a relaxed pace.", 350),
        ("Evening Folk Performance", "Experience regional music, dance, or storytelling.", 750),
    ],
    "shopping": [
        ("Morning Craft Bazaar", "Browse handmade souvenirs, textiles, and local goods.", 500),
        ("Artisan Cooperative & Boutiques", "Explore fixed-price local cooperatives and regional specialties.", 800),
        ("Night Market Stroll", "Wander lively evening stalls for trinkets and street snacks.", 400),
    ],
    "relaxation": [
        ("Slow Morning Cafe & Garden", "Start unhurried with local coffee or tea in a quiet garden.", 350),
        ("Wellness or Scenic Lounge", "Enjoy a peaceful afternoon spa, yoga, or lakeside reading session.", 1200),
        ("Calm Evening Waterfront Walk", "Take a gentle twilight walk away from crowded hubs.", 150),
    ],
    "mountains": [
        ("Sunrise Ridge & Pine Trail", "Walk scenic high-elevation viewpoints and forest paths in crisp morning air.", 300),
        ("Valley Pass & Cable Viewpoint", "Explore panoramic mountain overlooks and nearby hillside villages.", 850),
        ("Hillside Market & Warm Tea", "Browse mountain woollens and unwind at a cozy ridge-view cafe.", 300),
    ],
    "religious": [
        ("Morning Temple & Heritage Shrine", "Visit prominent sacred landmarks early for peaceful prayer and architecture.", 150),
        ("Spiritual Heritage & Museum Walk", "Explore historic monasteries, ghats, or cultural heritage complexes.", 250),
        ("Evening Aarti & Courtyard Walk", "Attend serene evening chants, lamps, or community gatherings.", 100),
    ],
}

ACCOMMODATION_GUIDE = {
    "hostel": "Shared dorms or private rooms in central backpacker hostels near transit hubs.",
    "budget_hotel": "Clean 2-star to 3-star guesthouses and budget hotels in well-connected neighborhoods.",
    "homestay": "Locally hosted family homestays or cottages offering regional meals and local tips.",
    "hotel": "Comfortable mid-range 3-star to 4-star hotels near primary sightseeing zones.",
    "resort": "Full-service resorts with leisure grounds, pool, or scenic retreat views.",
    "any": "Mix of central boutique stays, guesthouses, or mid-range hotels based on your daily budget.",
}

DEFAULT_DAY_THEMES = [
    "Arrival & First Impressions",
    "Local Highlights & Flavors",
    "Hidden Gems & Scenic Views",
    "Culture, Crafts & Neighborhoods",
    "Slow Exploration & Departure Prep",
]


def generate_fallback_itinerary(
    destination_name: str,
    duration: int,
    budget: float,
    travelers: int,
    interests: list[str] | None = None,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
    destination_obj=None,
    starting_location: str = "",
    preferred_transport: str = "any",
    weather_context: str = "",
) -> dict:
    """
    Generate a deterministic, realistic day-by-day itinerary without calling an external LLM.
    Uses Destination metadata (category, estimated_budget, best_season) when available.
    """
    chosen_interests = [i.lower() for i in (interests or []) if i.lower() in INTEREST_ACTIVITY_TEMPLATES]
    if not chosen_interests:
        if destination_obj and destination_obj.category in INTEREST_ACTIVITY_TEMPLATES:
            chosen_interests = [destination_obj.category, "food", "culture"]
        elif destination_obj and destination_obj.category == "mountain":
            chosen_interests = ["mountains", "nature", "food"]
        else:
            chosen_interests = ["culture", "food", "nature"]

    style_factor = STYLE_MULTIPLIERS.get(travel_style, 1.0)
    dest_daily_budget = float(destination_obj.estimated_budget) if destination_obj else 2800.0
    region_note = (
        f" in {destination_obj.region}, {destination_obj.country}"
        if destination_obj
        else ""
    )

    days = []
    time_slots = ["morning", "afternoon", "evening"]

    for day_num in range(1, duration + 1):
        theme = DEFAULT_DAY_THEMES[(day_num - 1) % len(DEFAULT_DAY_THEMES)]
        activities = []

        for slot_idx, slot in enumerate(time_slots):
            interest_key = chosen_interests[(day_num + slot_idx - 1) % len(chosen_interests)]
            templates = INTEREST_ACTIVITY_TEMPLATES[interest_key]
            act_name, act_desc, base_cost = templates[(day_num + slot_idx) % len(templates)]

            scaled_cost = round(base_cost * style_factor * travelers, 2)
            activities.append(
                {
                    "time_slot": slot,
                    "name": f"{act_name} ({destination_name})",
                    "description": f"{act_desc} Curated for a {travel_style} pace.",
                    "category": interest_key,
                    "estimated_cost": scaled_cost,
                }
            )

        days.append(
            {
                "day": day_num,
                "title": f"Day {day_num}: {theme}",
                "activities": activities,
                "food_suggestions": [
                    f"Regional breakfast specialty in {destination_name}",
                    f"Popular neighborhood lunch spot near Day {day_num} stops",
                    "Light local street-food or cafe dinner",
                ],
            }
        )

    best_season_tip = (
        f"Recommended season for {destination_name}: {destination_obj.best_season}."
        if destination_obj and destination_obj.best_season
        else f"Check local seasonal conditions for {destination_name} before booking."
    )
    origin_clause = f" starting from {starting_location}" if starting_location else ""
    transport_tip = (
        f"Preferred transport mode ({preferred_transport.replace('_', ' ')}): compare schedules and station/airport transfers ahead of time."
        if preferred_transport and preferred_transport != "any"
        else "Book key intercity transfers early for smoother schedules."
    )
    travel_tips = [
        best_season_tip,
        transport_tip,
        "Keep digital and offline copies of your itinerary and local emergency contacts.",
    ]
    if weather_context:
        travel_tips.append(f"Weather note: {weather_context}")

    acc_guide = ACCOMMODATION_GUIDE.get(accommodation_preference, ACCOMMODATION_GUIDE["any"])
    accommodation_suggestions = [
        f"Preferred stay ({accommodation_preference.replace('_', ' ')}): {acc_guide}",
        f"Look for stays in central or transit-friendly neighborhoods of {destination_name} to save local commute time.",
    ]

    itinerary = {
        "destination": destination_name,
        "summary": (
            f"A {duration}-day {travel_style} itinerary for {travelers} traveler(s) to "
            f"{destination_name}{region_note}{origin_clause}, tailored around {', '.join(chosen_interests)}."
        ),
        "days": days,
        "budget_breakdown": {
            "transportation": round(dest_daily_budget * 0.22 * duration * travelers * style_factor, 2),
            "accommodation": 0,  # Computed deterministically in reconcile_budget
            "food": round(dest_daily_budget * 0.22 * duration * travelers * style_factor, 2),
            "activities": 0,  # Computed from activities in reconcile_budget
            "miscellaneous": round(dest_daily_budget * 0.10 * duration * travelers, 2),
        },
        "estimated_total": 0.0,
        "budget_comparison": {},
        "accommodation_suggestions": accommodation_suggestions,
        "travel_tips": travel_tips,
        "disclaimer": DISCLAIMER_TEXT,
    }

    return reconcile_budget(
        itinerary=itinerary,
        user_budget=budget,
        duration=duration,
        travelers=travelers,
        travel_style=travel_style,
        accommodation_preference=accommodation_preference,
        destination_daily_budget=dest_daily_budget,
    )
