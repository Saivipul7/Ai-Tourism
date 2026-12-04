"""Server-side budget feasibility, 6-category allocation, and transparent assumption logic."""

import math

from .validators import DISCLAIMER_TEXT

STYLE_MULTIPLIERS = {
    "backpacker": 0.75,
    "budget": 0.85,
    "standard": 1.0,
    "family": 1.1,
    "relaxed": 1.05,
    "adventure": 1.1,
    "luxury": 1.65,
}

ACCOMMODATION_DAILY_PER_PERSON = {
    "hostel": 650.0,
    "budget": 1100.0,
    "budget_hotel": 1250.0,
    "homestay": 1500.0,
    "standard": 2200.0,
    "hotel": 2400.0,
    "premium": 4800.0,
    "resort": 5000.0,
    "any": 2000.0,
}

# Nightly room rate (twin-sharing, INR/room/night) for realistic group accommodation math
ACCOMMODATION_ROOM_RATES = {
    "hostel": 1100.0,       # ~2 beds @ 550-650
    "budget": 1200.0,
    "budget_hotel": 1350.0,
    "homestay": 1650.0,
    "standard": 2400.0,
    "hotel": 2500.0,
    "premium": 5200.0,
    "resort": 5600.0,
    "any": 2200.0,
}

FOOD_DAILY_ADULT_RATE = {
    "budget_street": 420.0,
    "vegetarian": 550.0,
    "jain": 580.0,
    "vegan": 650.0,
    "any": 650.0,
    "local": 650.0,
    "halal": 700.0,
    "non_vegetarian": 780.0,
}

PACE_DAILY_LOCAL_TRANSPORT = {
    "relaxed": 320.0,
    "balanced": 480.0,
    "packed": 650.0,
}


def _rooms_required(adults: int, children: int, travel_type: str, is_budget_tier: bool = False) -> int:
    """Compute realistic hotel/stay room count from party composition."""
    ttype = (travel_type or "solo").lower()
    if adults <= 1 and children == 0:
        return 1
    if ttype == "couple" and adults <= 2 and children == 0:
        return 1
    if ttype == "family" and adults <= 2 and children <= 2:
        return 1
    if ttype == "friends" and is_budget_tier and children == 0:
        return max(1, math.ceil(max(adults, 1) / 3.0))
    adult_rooms = math.ceil(max(adults, 1) / 2.0)
    extra_child_rooms = math.ceil(max(children - adult_rooms, 0) / 2.0) if adults <= 2 else math.ceil(children / 2.0)
    return max(1, adult_rooms + (extra_child_rooms if children > 2 else 0))


def _build_contextual_alternatives(
    user_budget: float,
    estimated_total: float,
    duration: int,
    travelers: int,
    preferred_transport: str,
    accommodation_preference: str,
    starting_location: str,
    transport_plan: dict | None,
    detailed: dict,
) -> list[str]:
    """Generate concrete, actionable cost-saving recommendations tailored to why a trip is over budget."""
    alternatives = []
    if duration > 2:
        avg_daily = estimated_total / max(duration, 1)
        suggested_days = max(2, min(duration - 1, math.floor(user_budget / max(avg_daily, 1))))
        alternatives.append(
            f"Shorten the trip from {duration} days to {suggested_days} days to lower stay, meal, and local transit costs."
        )

    if transport_plan and transport_plan.get("options"):
        train_opt = next((o for o in transport_plan["options"] if o["mode"] == "train"), None)
        bus_opt = next((o for o in transport_plan["options"] if o["mode"] == "bus" and o["viable"]), None)
        current_trans = detailed.get("outbound_return_transport", 0)
        if preferred_transport == "flight" and train_opt and train_opt["estimated_round_trip_cost"] < current_trans:
            save_amt = round(current_trans - train_opt["estimated_round_trip_cost"])
            alternatives.append(
                f"Switch from flights to sleeper/3AC trains (estimated savings ~INR {save_amt:,})."
            )
        elif bus_opt and bus_opt["estimated_round_trip_cost"] < current_trans * 0.9:
            save_amt = round(current_trans - bus_opt["estimated_round_trip_cost"])
            alternatives.append(
                f"Compare budget intercity bus or second-class rail tickets (could save ~INR {save_amt:,})."
            )

    if accommodation_preference not in {"budget", "hostel", "budget_hotel"}:
        alternatives.append(
            "Switch from standard/premium hotels to shared hostels, dorms, or budget guesthouses (saves ~45-65% on stays)."
        )
    else:
        alternatives.append(
            "Look for multi-bed family rooms or dormitories slightly outside main tourist hubs."
        )

    alternatives.append(
        "Prioritize free public attractions (beaches, parks, temples, markets, scenic viewpoints) and local public buses/shared autos."
    )

    if starting_location and detailed.get("outbound_return_transport", 0) > user_budget * 0.45:
        alternatives.append(
            f"Intercity travel from {starting_location} consumes a large share of your budget; consider a closer destination within 250-400 km."
        )

    return alternatives


def reconcile_budget(
    itinerary: dict,
    user_budget: float,
    duration: int,
    travelers: int,
    travel_style: str = "standard",
    accommodation_preference: str = "any",
    destination_daily_budget: float | None = None,
    adults: int | None = None,
    children: int = 0,
    budget_type: str = "group",
    travel_type: str = "solo",
    preferred_transport: str = "any",
    food_preference: str = "any",
    travel_pace: str = "balanced",
    transport_plan: dict | None = None,
    starting_location: str = "",
) -> dict:
    """
    Recompute 6-category budget breakdown, group/per-person totals, day-wise expenses,
    and honest feasibility comparison server-side. Never trusts LLM arithmetic.
    """
    eff_adults = max(1, int(adults if adults is not None else max(1, travelers - int(children or 0))))
    eff_children = max(0, int(children or 0))
    eff_travelers = max(1, eff_adults + eff_children)

    entered_budget = round(float(user_budget), 2)
    if (budget_type or "group").lower() == "per_person":
        group_budget = round(entered_budget * eff_travelers, 2)
    else:
        group_budget = entered_budget

    activities_total = round(
        sum(
            float(activity.get("estimated_cost", 0))
            for day in itinerary.get("days", [])
            for activity in day.get("activities", [])
        ),
        2,
    )

    nights = max(duration - 1, 1)
    per_person_daily = group_budget / (eff_travelers * max(duration, 1))
    effective_acc_pref = (accommodation_preference or "any").lower()
    if effective_acc_pref == "any":
        if per_person_daily <= 2200:
            effective_acc_pref = "budget"
        elif per_person_daily <= 4800:
            effective_acc_pref = "standard"
        else:
            effective_acc_pref = "premium"
    is_budget_stay = effective_acc_pref in {"budget", "hostel", "budget_hotel"}
    rooms = _rooms_required(eff_adults, eff_children, travel_type, is_budget_tier=is_budget_stay)

    raw_breakdown = itinerary.get("budget_breakdown") or {}
    raw_trans = float(raw_breakdown.get("transportation") or 0)
    raw_acc = float(raw_breakdown.get("accommodation") or 0)
    raw_food = float(raw_breakdown.get("food") or 0)
    raw_misc = float(raw_breakdown.get("miscellaneous") or 0)

    # Preserve legacy exact AI numbers ONLY when no origin/transport plan was computed
    # AND the LLM supplied realistic non-zero figures above sanity floors.
    has_realistic_ai_figures = (
        transport_plan is None
        and not starting_location
        and raw_trans >= 200.0
        and raw_acc >= 500.0 * nights
        and raw_food >= 300.0 * duration * eff_travelers
        and raw_misc >= 100.0
    )

    if has_realistic_ai_figures:
        outbound_return_cost = 0.0
        local_transport_cost = round(raw_trans, 2)
        accommodation_cost = round(raw_acc, 2)
        food_cost = round(raw_food, 2)
        misc_cost = round(raw_misc, 2)
    else:
        # 1. Outbound & return intercity transportation
        if transport_plan and transport_plan.get("selected_estimate_inr") is not None:
            outbound_return_cost = round(float(transport_plan["selected_estimate_inr"]), 2)
        elif starting_location:
            outbound_return_cost = round(1400.0 * (eff_adults + 0.5 * eff_children), 2)
        else:
            outbound_return_cost = 0.0

        # 2. Local destination transportation (cabs/autos/metro/ferry between daily stops)
        daily_local = PACE_DAILY_LOCAL_TRANSPORT.get((travel_pace or "balanced").lower(), 480.0)
        vehicle_factor = max(1.0, math.ceil(eff_travelers / 3.0))
        if effective_acc_pref in {"budget", "hostel", "budget_hotel"} or travel_style in {"budget", "backpacker"}:
            local_scale = 0.8
        elif effective_acc_pref in {"premium", "resort"} or travel_style == "luxury":
            local_scale = 1.4
        else:
            local_scale = 1.0
        local_transport_cost = round(daily_local * duration * vehicle_factor * local_scale, 2)

        # 3. Accommodation (nights * rooms * room rate, adjusted carefully)
        room_rate = ACCOMMODATION_ROOM_RATES.get(effective_acc_pref, 2200.0)
        if effective_acc_pref == "hostel" and eff_travelers >= 1:
            accommodation_cost = round(650.0 * eff_travelers * nights, 2)
        else:
            acc_style_adj = 0.9 if travel_style in {"budget", "backpacker"} else 1.25 if travel_style == "luxury" else 1.0
            accommodation_cost = round(room_rate * rooms * nights * acc_style_adj, 2)

        # 4. Food & beverages
        adult_food = FOOD_DAILY_ADULT_RATE.get((food_preference or "any").lower(), 650.0)
        if effective_acc_pref in {"premium", "resort"} or travel_style == "luxury":
            adult_food *= 1.35
        elif effective_acc_pref in {"budget", "hostel", "budget_hotel"} or travel_style in {"budget", "backpacker"}:
            adult_food *= 0.85
        child_food = adult_food * 0.6
        food_cost = round(((adult_food * eff_adults) + (child_food * eff_children)) * duration, 2)

        # 5. Miscellaneous contingency
        effective_pax = eff_adults + 0.6 * eff_children
        misc_cost = round(max(150.0 * effective_pax * duration, 250.0), 2)

    transportation_total = round(outbound_return_cost + local_transport_cost, 2)

    budget_breakdown = {
        "transportation": transportation_total,
        "accommodation": accommodation_cost,
        "food": food_cost,
        "activities": activities_total,
        "miscellaneous": misc_cost,
    }
    detailed_breakdown = {
        "outbound_return_transport": outbound_return_cost,
        "local_transport": local_transport_cost,
        "accommodation": accommodation_cost,
        "food": food_cost,
        "activities": activities_total,
        "miscellaneous": misc_cost,
    }

    estimated_total = round(sum(budget_breakdown.values()), 2)
    per_person_budget = round(group_budget / eff_travelers, 2)
    per_person_estimated = round(estimated_total / eff_travelers, 2)
    remaining_budget = round(group_budget - estimated_total, 2)
    within_budget = estimated_total <= group_budget

    if not within_budget:
        feasibility_status = "insufficient"
    elif estimated_total > group_budget * 0.92:
        feasibility_status = "tight"
    else:
        feasibility_status = "feasible"

    # Build day-wise expense breakdown
    days_list = itinerary.get("days", [])
    num_days = max(len(days_list), duration, 1)
    per_day_local = round(local_transport_cost / num_days, 2)
    per_day_food = round(food_cost / num_days, 2)
    per_day_misc = round(misc_cost / num_days, 2)
    per_night_acc = round(accommodation_cost / nights, 2) if nights > 0 else 0.0

    day_wise_expenses = []
    for idx in range(1, num_days + 1):
        day_obj = days_list[idx - 1] if idx - 1 < len(days_list) else {}
        day_acts_cost = round(
            sum(float(a.get("estimated_cost", 0)) for a in day_obj.get("activities", [])),
            2,
        )
        if num_days == 1:
            day_intercity = outbound_return_cost
            day_acc = accommodation_cost
        else:
            day_intercity = round(outbound_return_cost / 2.0, 2) if idx in (1, num_days) else 0.0
            day_acc = per_night_acc if idx <= nights else 0.0

        day_total = round(day_acts_cost + day_intercity + day_acc + per_day_food + per_day_local + per_day_misc, 2)
        day_wise_expenses.append(
            {
                "day": idx,
                "intercity_transport": day_intercity,
                "local_transport": per_day_local,
                "accommodation": day_acc,
                "food": per_day_food,
                "activities": day_acts_cost,
                "miscellaneous": per_day_misc,
                "day_total": day_total,
            }
        )

    cost_assumptions = [
        f"Group size: {eff_adults} adult(s) and {eff_children} child(ren) ({travel_type} trip, {travel_pace} pace).",
        f"Budget basis: INR {entered_budget:,.0f} ({budget_type.replace('_', ' ')}) -> Total group cap INR {group_budget:,.0f}.",
        f"Accommodation estimate: {nights} night(s), {rooms} room(s)/unit(s) at {accommodation_preference.replace('_', ' ')} tier rates.",
        f"Food estimate: {food_preference.replace('_', ' ')} meal tier across {duration} day(s); children calculated at 60% adult rate.",
    ]
    if transport_plan:
        cost_assumptions.append(
            f"Intercity transport ({transport_plan['recommended_mode']}): based on ~{transport_plan['road_distance_km']} km one-way road distance ({transport_plan['distance_source']})."
        )
    cost_assumptions.append(
        "All transport, stay, food, and ticket amounts are transparent approximations, not live booking quotes."
    )

    if within_budget:
        warning = (
            f"Budget is tight (only INR {remaining_budget:,.0f} buffer remaining). Keep contingency funds handy."
            if feasibility_status == "tight"
            else None
        )
        cheaper_alternatives = (
            _build_contextual_alternatives(
                group_budget,
                estimated_total,
                duration,
                eff_travelers,
                preferred_transport,
                accommodation_preference,
                starting_location,
                transport_plan,
                detailed_breakdown,
            )[:2]
            if feasibility_status == "tight"
            else []
        )
    else:
        over_by = round(estimated_total - group_budget, 2)
        warning = (
            f"Estimated realistic trip cost (INR {estimated_total:,.0f}, or INR {per_person_estimated:,.0f}/person) "
            f"exceeds your INR {group_budget:,.0f} budget by INR {over_by:,.0f}."
        )
        cheaper_alternatives = _build_contextual_alternatives(
            group_budget,
            estimated_total,
            duration,
            eff_travelers,
            preferred_transport,
            accommodation_preference,
            starting_location,
            transport_plan,
            detailed_breakdown,
        )

    itinerary["budget_breakdown"] = budget_breakdown
    itinerary["detailed_budget_breakdown"] = detailed_breakdown
    itinerary["day_wise_expenses"] = day_wise_expenses
    itinerary["estimated_total"] = estimated_total
    itinerary["budget_comparison"] = {
        "budget_type": budget_type,
        "entered_budget": entered_budget,
        "user_budget": group_budget,
        "per_person_budget": per_person_budget,
        "per_person_estimated": per_person_estimated,
        "remaining_budget": remaining_budget,
        "difference": remaining_budget,
        "within_budget": within_budget,
        "feasibility_status": feasibility_status,
        "warning": warning,
        "cheaper_alternatives": cheaper_alternatives,
    }
    itinerary["cost_assumptions"] = cost_assumptions
    itinerary["disclaimer"] = DISCLAIMER_TEXT
    return itinerary
