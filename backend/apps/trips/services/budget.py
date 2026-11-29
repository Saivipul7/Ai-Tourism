"""Server-side budget calculation and comparison logic."""

from .validators import DISCLAIMER_TEXT

STYLE_MULTIPLIERS = {
    "backpacker": 0.75,
    "budget": 0.85,
    "standard": 1.0,
    "family": 1.15,
    "relaxed": 1.1,
    "adventure": 1.1,
    "luxury": 1.85,
}

ACCOMMODATION_DAILY_PER_PERSON = {
    "hostel": 700.0,
    "budget_hotel": 1300.0,
    "homestay": 1500.0,
    "hotel": 2400.0,
    "resort": 4500.0,
    "any": 1800.0,
}


def reconcile_budget(
    itinerary: dict,
    user_budget: float,
    duration: int,
    travelers: int,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
    destination_daily_budget: float | None = None,
) -> dict:
    """
    Recompute budget_breakdown and estimated_total server-side from activity costs.
    Never trusts the LLM's arithmetic and always enforces budget comparison fields.
    """
    activities_total = round(
        sum(
            float(activity.get("estimated_cost", 0))
            for day in itinerary.get("days", [])
            for activity in day.get("activities", [])
        ),
        2,
    )

    style_factor = STYLE_MULTIPLIERS.get(travel_style, 1.0)
    base_daily = float(destination_daily_budget) if destination_daily_budget else 2800.0

    raw_breakdown = itinerary.get("budget_breakdown", {})

    # Use AI-provided non-zero estimates if present, otherwise compute deterministic estimates
    accommodation_cost = float(raw_breakdown.get("accommodation") or 0)
    if accommodation_cost <= 0:
        acc_rate = ACCOMMODATION_DAILY_PER_PERSON.get(accommodation_preference, 1800.0)
        accommodation_cost = round(acc_rate * duration * travelers * style_factor, 2)

    transportation_cost = float(raw_breakdown.get("transportation") or 0)
    if transportation_cost <= 0:
        transportation_cost = round((base_daily * 0.25) * duration * travelers * style_factor, 2)

    food_cost = float(raw_breakdown.get("food") or 0)
    if food_cost <= 0:
        food_cost = round((base_daily * 0.22) * duration * travelers * style_factor, 2)

    misc_cost = float(raw_breakdown.get("miscellaneous") or 0)
    if misc_cost <= 0:
        misc_cost = round((base_daily * 0.10) * duration * travelers, 2)

    budget_breakdown = {
        "transportation": round(transportation_cost, 2),
        "accommodation": round(accommodation_cost, 2),
        "food": round(food_cost, 2),
        "activities": activities_total,
        "miscellaneous": round(misc_cost, 2),
    }

    estimated_total = round(sum(budget_breakdown.values()), 2)
    user_budget_val = round(float(user_budget), 2)
    difference = round(user_budget_val - estimated_total, 2)
    within_budget = estimated_total <= user_budget_val

    if within_budget:
        warning = None
        cheaper_alternatives = []
    else:
        over_by = round(estimated_total - user_budget_val, 2)
        warning = (
            f"Approximate estimated cost (INR {estimated_total:,.0f}) exceeds your budget "
            f"(INR {user_budget_val:,.0f}) by INR {over_by:,.0f}. All costs are estimates."
        )
        cheaper_alternatives = [
            "Switch accommodation to hostels, homestays, or budget guesthouses outside the city center.",
            "Use local buses, metro, or shared cabs instead of private transfers.",
            "Eat at neighborhood cafes and local markets rather than tourist-zone restaurants.",
            "Prioritize free public landmarks, parks, and walking tours over paid excursions.",
        ]

    itinerary["budget_breakdown"] = budget_breakdown
    itinerary["estimated_total"] = estimated_total
    itinerary["budget_comparison"] = {
        "user_budget": user_budget_val,
        "difference": difference,
        "within_budget": within_budget,
        "warning": warning,
        "cheaper_alternatives": cheaper_alternatives,
    }
    itinerary["disclaimer"] = DISCLAIMER_TEXT
    return itinerary
