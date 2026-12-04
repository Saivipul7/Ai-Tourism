import { BedDouble, CalendarClock, CheckCircle2, ExternalLink, Info, Navigation, Route, Utensils } from "lucide-react";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import { formatINR } from "../../utils/formatters";

export function recalculateItineraryTransportMode(itinerary, newMode) {
  if (!itinerary?.transport_plan?.options?.length) return itinerary;
  const chosen = itinerary.transport_plan.options.find((opt) => opt.mode === newMode);
  if (!chosen) return itinerary;

  const newIntercity = Number(chosen.estimated_round_trip_cost || 0);
  const oldDetailed = itinerary.detailed_budget_breakdown || {};
  const localTrans = Number(oldDetailed.local_transport || 0);
  const accommodation = Number(oldDetailed.accommodation || 0);
  const food = Number(oldDetailed.food || 0);
  const activities = Number(oldDetailed.activities || itinerary.budget_breakdown?.activities || 0);
  const miscellaneous = Number(oldDetailed.miscellaneous || itinerary.budget_breakdown?.miscellaneous || 0);

  const newDetailed = {
    ...oldDetailed,
    outbound_return_transport: newIntercity,
    local_transport: localTrans,
    accommodation,
    food,
    activities,
    miscellaneous,
  };
  const newTransportation = Math.round((newIntercity + localTrans) * 100) / 100;
  const newBreakdown = {
    ...(itinerary.budget_breakdown || {}),
    transportation: newTransportation,
    accommodation,
    food,
    activities,
    miscellaneous,
  };
  const newTotal =
    Math.round((newTransportation + accommodation + food + activities + miscellaneous) * 100) / 100;

  const oldComparison = itinerary.budget_comparison || {};
  const groupBudget = Number(oldComparison.user_budget || 0);
  const travelers = Math.max(1, Number(itinerary.trip_metadata?.travelers || 1));
  const perPersonEst = Math.round((newTotal / travelers) * 100) / 100;
  const remaining = Math.round((groupBudget - newTotal) * 100) / 100;
  const withinBudget = groupBudget > 0 ? newTotal <= groupBudget : true;
  const feasibilityStatus = !withinBudget
    ? "insufficient"
    : newTotal > groupBudget * 0.92
    ? "tight"
    : "feasible";
  const warning = !withinBudget
    ? `Estimated realistic trip cost (INR ${newTotal.toLocaleString("en-IN")}, or INR ${perPersonEst.toLocaleString("en-IN")}/person) exceeds your INR ${groupBudget.toLocaleString("en-IN")} budget by INR ${Math.abs(remaining).toLocaleString("en-IN")}.`
    : feasibilityStatus === "tight"
    ? `Budget is tight (only INR ${remaining.toLocaleString("en-IN")} buffer remaining). Keep contingency funds handy.`
    : null;

  const oldDaysExpenses = Array.isArray(itinerary.day_wise_expenses)
    ? itinerary.day_wise_expenses
    : [];
  const totalDays = oldDaysExpenses.length;
  const newDaysExpenses = oldDaysExpenses.map((row, idx) => {
    let dayIntercity = 0;
    if (totalDays === 1) {
      dayIntercity = newIntercity;
    } else if (idx === 0 || idx === totalDays - 1) {
      dayIntercity = Math.round((newIntercity / 2) * 100) / 100;
    }
    const dayTotal =
      Math.round(
        (dayIntercity +
          Number(row.local_transport || 0) +
          Number(row.accommodation || 0) +
          Number(row.food || 0) +
          Number(row.activities || 0) +
          Number(row.miscellaneous || 0)) *
          100
      ) / 100;
    return { ...row, intercity_transport: dayIntercity, day_total: dayTotal };
  });

  return {
    ...itinerary,
    trip_metadata: itinerary.trip_metadata
      ? { ...itinerary.trip_metadata, preferred_transport: newMode }
      : undefined,
    transport_plan: {
      ...itinerary.transport_plan,
      recommended_mode: newMode,
      preferred_transport: newMode,
      selected_estimate_inr: newIntercity,
      selected_one_way_hours: chosen.estimated_one_way_hours,
    },
    budget_breakdown: newBreakdown,
    detailed_budget_breakdown: newDetailed,
    day_wise_expenses: newDaysExpenses,
    estimated_total: newTotal,
    budget_comparison: {
      ...oldComparison,
      per_person_estimated: perPersonEst,
      remaining_budget: remaining,
      difference: remaining,
      within_budget: withinBudget,
      feasibility_status: feasibilityStatus,
      warning,
    },
  };
}

export function extractItineraryMapMarkers(itinerary) {
  if (!itinerary) return [];
  const markers = [];
  const seen = new Set();

  (itinerary.days || []).forEach((day) => {
    (day.activities || []).forEach((act, idx) => {
      const lat = Number(act.latitude);
      const lng = Number(act.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const key = `${act.name}-${lat.toFixed(4)}-${lng.toFixed(4)}`;
        if (!seen.has(key)) {
          seen.add(key);
          markers.push({
            id: `day-${day.day}-act-${idx}`,
            lat,
            lng,
            title: `Day ${day.day}: ${act.name}`,
            category: act.category || "Attraction",
            address: act.address || "",
          });
        }
      }
    });
  });

  (itinerary.accommodation_recommendations || []).slice(0, 4).forEach((stay, idx) => {
    const lat = Number(stay.latitude);
    const lng = Number(stay.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      markers.push({
        id: `stay-${idx}`,
        lat,
        lng,
        title: `Stay: ${stay.name}`,
        category: stay.category || "Accommodation",
        address: stay.address || "",
      });
    }
  });

  return markers;
}

export function DataFreshnessBar({ itinerary }) {
  const ds = itinerary?.data_sources;
  const lastUpdated = itinerary?.last_updated;
  if (!ds && !lastUpdated) return null;

  const formattedTime = lastUpdated
    ? new Date(lastUpdated).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : null;

  return (
    <Card className="mb-6 border-slate-200 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {ds?.places_available ? (
            <Badge variant="brand">
              <CheckCircle2 className="h-3 w-3" />
              Places: {ds.places_source} ({ds.places_freshness === "cached_external" ? "Cached" : "Live"})
            </Badge>
          ) : (
            <Badge variant="neutral">
              <Info className="h-3 w-3" />
              Places: {ds?.places_source || "Unavailable"}
            </Badge>
          )}
          {ds?.weather_available ? (
            <Badge variant="teal">Weather: {ds.weather_source} (Live)</Badge>
          ) : (
            <Badge variant="neutral">Weather: Unavailable</Badge>
          )}
          <Badge variant="neutral">Costs: Estimated (INR)</Badge>
        </div>
        {formattedTime && (
          <span className="inline-flex items-center gap-1 text-slate-500">
            <CalendarClock className="h-3.5 w-3.5" />
            Last updated: {formattedTime}
          </span>
        )}
      </div>
    </Card>
  );
}

export function TransportPlanCard({ transportPlan, onSelectMode = null }) {
  if (!transportPlan) return null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal">
            <Route className="h-5 w-5 text-brand-600" />
            Intercity Travel &amp; Route Options
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {transportPlan.starting_location} → {transportPlan.destination}:{" "}
            <strong className="text-charcoal">{transportPlan.road_distance_km} km</strong> road (
            {transportPlan.straight_line_km} km straight-line) • {transportPlan.distance_source}
          </p>
          {onSelectMode && (
            <p className="mt-1 text-xs font-medium text-teal-700">
              Click any travel mode below to switch and recalculate your total trip cost.
            </p>
          )}
        </div>
        <Badge variant="neutral">
          {transportPlan.distance_is_estimated ? "Estimated route" : "OSRM routing"}
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {(transportPlan.options || []).map((opt) => {
          const isSelected = opt.mode === transportPlan.recommended_mode;
          const hasCostRange = Array.isArray(opt.cost_range_inr) && opt.cost_range_inr[1] > 0;
          const canSelect = Boolean(onSelectMode) && (opt.viable || hasCostRange);
          return (
            <div
              key={opt.mode}
              role={canSelect ? "button" : undefined}
              tabIndex={canSelect ? 0 : undefined}
              onClick={() => canSelect && !isSelected && onSelectMode(opt.mode)}
              onKeyDown={(e) => {
                if (canSelect && !isSelected && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onSelectMode(opt.mode);
                }
              }}
              className={`rounded-xl border p-3.5 text-sm transition ${
                isSelected
                  ? "border-brand-600 bg-brand-50/50 ring-1 ring-brand-500/30"
                  : canSelect
                  ? "cursor-pointer border-slate-200 bg-white hover:border-brand-400 hover:bg-slate-50/70"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-charcoal">{opt.label}</span>
                {isSelected ? (
                  <Badge variant="brand">Selected</Badge>
                ) : canSelect ? (
                  <span className="rounded-md border border-brand-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                    Select
                  </span>
                ) : null}
              </div>
              {hasCostRange && (
                <p className="mt-1.5 text-xs text-slate-600">
                  Est. round trip:{" "}
                  <strong className="text-charcoal">
                    {formatINR(opt.cost_range_inr[0])} – {formatINR(opt.cost_range_inr[1])}
                  </strong>
                  {opt.estimated_one_way_hours ? ` • ~${opt.estimated_one_way_hours} hrs one-way` : ""}
                </p>
              )}
              <p className={`mt-1 text-[11px] ${opt.viable ? "text-slate-500" : "text-amber-700"}`}>
                {opt.note}
              </p>
              {opt.booking_link?.url && (
                <a
                  href={opt.booking_link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  {opt.booking_link.label}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-500">{transportPlan.disclaimer}</p>
    </Card>
  );
}

export function RealPlacesCards({ itinerary }) {
  const stays = itinerary?.accommodation_recommendations || [];
  const dining = itinerary?.restaurant_recommendations || [];
  const expenses = itinerary?.day_wise_expenses || [];

  return (
    <>
      {stays.length > 0 && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal">
              <BedDouble className="h-5 w-5 text-teal-600" />
              Verified Stays (OpenStreetMap)
            </h2>
            <Badge variant="neutral">Rates estimated</Badge>
          </div>
          <div className="mt-4 space-y-3">
            {stays.slice(0, 5).map((stay, idx) => (
              <div key={stay.id || idx} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-charcoal">{stay.name}</span>
                  <span className="text-xs font-bold text-brand-700">
                    ~{formatINR(stay.estimated_room_rate_inr)}/night
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {stay.category?.replace("_", " ")}
                  {stay.distance_from_center_km != null ? ` • ${stay.distance_from_center_km} km from center` : ""}
                  {stay.address ? ` • ${stay.address}` : ""}
                </p>
                {stay.website && (
                  <a
                    href={stay.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                  >
                    Website <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {dining.length > 0 && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal">
              <Utensils className="h-5 w-5 text-accent-500" />
              Verified Dining Spots (OSM)
            </h2>
            <Badge variant="brand">Real POIs</Badge>
          </div>
          <div className="mt-4 space-y-2.5">
            {dining.slice(0, 6).map((rest, idx) => (
              <div key={rest.id || idx} className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-sm text-charcoal">{rest.name}</p>
                <p className="mt-0.5 text-slate-500">
                  {rest.cuisine ? `${rest.cuisine} • ` : ""}
                  {rest.diet_vegetarian === "yes" ? "Vegetarian confirmed • " : ""}
                  {rest.distance_from_center_km != null ? `${rest.distance_from_center_km} km from center` : ""}
                  {rest.address ? ` • ${rest.address}` : ""}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {expenses.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal">
            <Navigation className="h-5 w-5 text-brand-600" />
            Day-Wise Estimated Spend
          </h2>
          <div className="mt-3 space-y-2">
            {expenses.map((row) => (
              <div
                key={row.day}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-charcoal">Day {row.day}</span>
                <span className="text-slate-500">
                  Stay {formatINR(row.accommodation)} • Food {formatINR(row.food)} • Stops {formatINR(row.activities)}
                </span>
                <span className="font-bold text-brand-700">{formatINR(row.day_total)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

