import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BedDouble,
  Bookmark,
  Download,
  MapPin,
  MessageSquare,
  Printer,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api/errors";
import { fetchExchangeRates, fetchWeather, geocodePlace } from "../api/services";
import { saveTrip as saveTripApi } from "../api/trips";
import MapView from "../components/destinations/MapView";
import NearbyPlaces from "../components/external/NearbyPlaces";
import WeatherCard from "../components/external/WeatherCard";
import BudgetBreakdown from "../components/itinerary/BudgetBreakdown";
import DayCard from "../components/itinerary/DayCard";
import {
  DataFreshnessBar,
  RealPlacesCards,
  TransportPlanCard,
  extractItineraryMapMarkers,
  recalculateItineraryTransportMode,
} from "../components/itinerary/RealTripInsights";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../utils/formatters";

const STORAGE_KEY = "tripwise_itinerary";

function readStoredItinerary() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export default function ItineraryResult() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const [itinerary, setItinerary] = useState(
    () => location.state?.itinerary || readStoredItinerary()
  );
  useEffect(() => {
    if (location.state?.itinerary) {
      setItinerary(location.state.itinerary);
    }
  }, [location.state?.itinerary]);

  const plannerValues = location.state?.plannerValues;
  const backendDestCoords = itinerary?.trip_metadata?.destination_coords
    ? {
        lat: Number(itinerary.trip_metadata.destination_coords.latitude),
        lng: Number(itinerary.trip_metadata.destination_coords.longitude),
      }
    : null;
  const initialCoords = location.state?.coords || backendDestCoords || null;

  const [coords, setCoords] = useState(initialCoords);
  const [weather, setWeather] = useState(
    itinerary?.weather_summary?.available ? itinerary.weather_summary : null
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [nearbyMarkers, setNearbyMarkers] = useState([]);
  const [currency, setCurrency] = useState("INR");
  const [fxInfo, setFxInfo] = useState(null);

  const coordsRef = useRef({
    destination: initialCoords ? itinerary?.destination || null : null,
    coords: initialCoords,
  });

  const [storedValues, setStoredValues] = useState(() => {
    if (plannerValues) return plannerValues;
    try {
      return JSON.parse(sessionStorage.getItem("tripwise_planner_values"));
    } catch {
      return null;
    }
  });

  const handleSelectTransportMode = (mode) => {
    if (!itinerary) return;
    const updated = recalculateItineraryTransportMode(itinerary, mode);
    setItinerary(updated);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    if (storedValues) {
      const nextStored = { ...storedValues, preferredTransport: mode };
      setStoredValues(nextStored);
      sessionStorage.setItem("tripwise_planner_values", JSON.stringify(nextStored));
    }
    showToast(
      `Switched to ${mode.toUpperCase()} — new estimated total ${formatINR(updated.estimated_total)}`,
      "success"
    );
  };

  const loadExternalContext = useCallback(async () => {
    if (!itinerary?.destination) return;
    setWeatherLoading(true);
    try {
      let resolved =
        coordsRef.current.destination === itinerary.destination ? coordsRef.current.coords : null;

      if (!resolved) {
        const geo = await geocodePlace(itinerary.destination);
        const first = (geo.results || [])[0];
        if (first) {
          resolved = { lat: first.latitude, lng: first.longitude };
          coordsRef.current = { destination: itinerary.destination, coords: resolved };
          setCoords(resolved);
        }
      }

      const weatherData = await fetchWeather({
        lat: resolved?.lat,
        lon: resolved?.lng,
        destination: itinerary.destination,
        startDate: storedValues?.startDate || undefined,
        endDate: storedValues?.endDate || undefined,
      });
      setWeather(weatherData);

      if (!resolved && weatherData?.available && weatherData.latitude && weatherData.longitude) {
        const fallbackCoords = { lat: weatherData.latitude, lng: weatherData.longitude };
        coordsRef.current = { destination: itinerary.destination, coords: fallbackCoords };
        setCoords(fallbackCoords);
      }
    } catch {
      if (!itinerary?.weather_summary?.available) {
        setWeather({
          available: false,
          reason: "Live weather could not be retrieved right now.",
        });
      }
    } finally {
      setWeatherLoading(false);
    }
  }, [itinerary?.destination, itinerary?.weather_summary?.available, storedValues?.startDate, storedValues?.endDate]);

  useEffect(() => {
    loadExternalContext();
  }, [loadExternalContext]);

  useEffect(() => {
    fetchExchangeRates()
      .then((data) => setFxInfo(data))
      .catch(() => setFxInfo(null));
  }, []);

  const handlePlacesLoaded = useCallback((places) => {
    setNearbyMarkers(
      (places || []).slice(0, 12).map((p) => ({
        id: p.id,
        lat: p.latitude,
        lng: p.longitude,
        title: p.name,
        subtitle: p.address || "",
        category: p.category,
        distance_km: p.distance_km,
      }))
    );
  }, []);

  if (!itinerary) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Card className="p-8">
          <h1 className="text-2xl font-bold text-charcoal">No itinerary to display</h1>
          <p className="mt-2 text-sm text-slate-600">
            Generate a personalized trip first to view your day-by-day plan.
          </p>
          <div className="mt-6">
            <Button variant="primary" onClick={() => navigate("/planner")}>
              Open Trip Planner
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const comparison = itinerary.budget_comparison || {};
  const withinBudget = comparison.within_budget !== false;
  const availableCurrencies = fxInfo?.available ? Object.keys(fxInfo.rates || {}) : ["INR"];
  const activeRate = fxInfo?.available && fxInfo.rates?.[currency] ? fxInfo.rates[currency] : 1;

  const regenerate = () => {
    navigate("/planner", { state: { plannerValues: storedValues } });
  };

  const handleExportText = () => {
    const lines = [
      `Dora — The Explorer Itinerary: ${itinerary.destination}`,
      itinerary.summary || "",
      "",
      `Estimated Total (Approx.): ${formatINR(itinerary.estimated_total)}`,
      itinerary.disclaimer || "All costs are approximate estimates, not live prices.",
      "",
      ...(itinerary.days || []).flatMap((day) => [
        `--- ${day.title} ---`,
        ...(day.activities || []).map(
          (a) => `[${a.time_slot}] ${a.name} (~${formatINR(a.estimated_cost)}): ${a.description}`
        ),
        day.food_suggestions?.length
          ? `Food suggestions: ${day.food_suggestions.join(", ")}`
          : "",
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(itinerary.destination || "dora-itinerary")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-itinerary.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const saveTrip = async () => {
    if (!isAuthenticated) {
      showToast("Please sign in to save this trip to your dashboard.", "info");
      navigate("/login", { state: { from: location } });
      return;
    }

    const meta = itinerary.trip_metadata || {};
    const payload = {
      duration: Number(storedValues?.duration || meta.duration || itinerary.days?.length || 1),
      budget: Number(
        storedValues?.budget || comparison.entered_budget || comparison.user_budget || itinerary.estimated_total || 10000
      ),
      budget_type: storedValues?.budgetType || meta.budget_type || "group",
      adults: Number(storedValues?.adults || meta.adults || 1),
      children: Number(storedValues?.children ?? meta.children ?? 0),
      travelers: Number(storedValues?.travelers || meta.travelers || 1),
      travel_type: storedValues?.travelType || meta.travel_type || "solo",
      interests: storedValues?.interests || meta.interests || [],
      travel_style: storedValues?.travelStyle || "standard",
      preferred_transport: storedValues?.preferredTransport || meta.preferred_transport || "any",
      accommodation_preference: storedValues?.accommodation || meta.accommodation_preference || "any",
      food_preference: storedValues?.foodPreference || meta.food_preference || "any",
      travel_pace: storedValues?.travelPace || meta.travel_pace || "balanced",
      starting_location: storedValues?.startingLocation || meta.starting_location || "",
      itinerary,
      estimated_cost: itinerary.estimated_total,
      is_within_budget: withinBudget,
      generated_by: itinerary.generated_by === "ai" ? "ai" : "fallback",
      destination_text: itinerary.destination,
    };
    if (storedValues?.destinationMode === "select" && storedValues?.destinationId) {
      payload.destination = Number(storedValues.destinationId);
    }
    if (storedValues?.startDate) payload.start_date = storedValues.startDate;
    if (storedValues?.endDate) payload.end_date = storedValues.endDate;

    setSaving(true);
    try {
      const created = await saveTripApi(payload);
      showToast("Trip saved to My Trips", "success");
      if (created?.id) {
        navigate(`/trips/${created.id}`);
      }
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save this trip."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Action toolbar */}
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate("/planner")}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to planner
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={regenerate}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Regenerate
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/assistant", { state: { itinerary } })}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Refine in Chat
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportText}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </Button>
          <Button variant="accent" size="sm" onClick={saveTrip} loading={saving}>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            Save Trip
          </Button>
        </div>
      </div>

      {/* Overview Header */}
      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {itinerary.generated_by === "ai" ? (
                <Badge variant="accent">
                  <Sparkles className="h-3 w-3" />
                  AI-generated estimate
                </Badge>
              ) : (
                <Badge variant="neutral">Offline fallback planner</Badge>
              )}
              {(storedValues?.startingLocation || itinerary.trip_metadata?.starting_location) && (
                <Badge variant="teal">
                  <MapPin className="h-3 w-3" />
                  From {storedValues?.startingLocation || itinerary.trip_metadata?.starting_location}
                </Badge>
              )}
            </div>
            <h1 className="text-3xl font-extrabold text-charcoal sm:text-4xl">
              {itinerary.destination}
            </h1>
            <p className="max-w-3xl leading-relaxed text-slate-600">{itinerary.summary}</p>
          </div>

          <div className="flex flex-wrap gap-3 text-sm">
            <div className="rounded-xl bg-canvas px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Duration</p>
              <p className="mt-1 font-bold text-charcoal">{itinerary.days?.length || 0} days</p>
            </div>
            <div className="rounded-xl bg-canvas px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Travelers</p>
              <p className="mt-1 font-bold text-charcoal">
                {itinerary.trip_metadata
                  ? `${itinerary.trip_metadata.adults}A${itinerary.trip_metadata.children ? ` + ${itinerary.trip_metadata.children}C` : ""}`
                  : storedValues?.travelers || "-"}
              </p>
            </div>
            {(storedValues?.startDate || itinerary.trip_metadata?.start_date) && (
              <div className="rounded-xl bg-canvas px-4 py-3 text-center">
                <p className="text-xs text-slate-500">Dates</p>
                <p className="mt-1 font-bold text-charcoal">
                  {storedValues?.startDate || itinerary.trip_metadata?.start_date}
                  {(storedValues?.endDate || itinerary.trip_metadata?.end_date)
                    ? ` → ${storedValues?.endDate || itinerary.trip_metadata?.end_date}`
                    : ""}
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      <DataFreshnessBar itinerary={itinerary} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <TransportPlanCard
            transportPlan={itinerary.transport_plan}
            onSelectMode={handleSelectTransportMode}
          />

          {(itinerary.days || []).map((day, idx) => (
            <DayCard
              key={day.day}
              day={day}
              dayExpense={(itinerary.day_wise_expenses || []).find((e) => e.day === day.day) || null}
              defaultExpanded={idx < 2}
            />
          ))}

          <WeatherCard
            weather={weather}
            loading={weatherLoading}
            onRetry={loadExternalContext}
            title={`Weather Forecast for ${itinerary.destination}`}
          />

          {coords && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-charcoal">Interactive Map</h2>
              <MapView
                latitude={coords.lat}
                longitude={coords.lng}
                name={itinerary.destination}
                subtitle="Planned destination & itinerary stops"
                markers={[...extractItineraryMapMarkers(itinerary), ...nearbyMarkers]}
                zoom={12}
              />
            </div>
          )}

          {coords && (
            <NearbyPlaces
              latitude={coords.lat}
              longitude={coords.lng}
              onPlacesLoaded={handlePlacesLoaded}
            />
          )}
        </div>

        <aside className="space-y-6 lg:col-span-4">
          {availableCurrencies.length > 1 && (
            <Card className="no-print flex items-center justify-between gap-3 p-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Display Currency
                </p>
                <p className="text-[11px] text-slate-500">Live rate date: {fxInfo.date}</p>
              </div>
              <select
                aria-label="Select display currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-charcoal focus:border-brand-600 focus:outline-none"
              >
                {availableCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </Card>
          )}

          <BudgetBreakdown
            breakdown={itinerary.budget_breakdown}
            detailedBreakdown={itinerary.detailed_budget_breakdown}
            estimatedTotal={itinerary.estimated_total}
            perPersonEstimated={comparison.per_person_estimated}
            costAssumptions={itinerary.cost_assumptions}
            currency={currency}
            exchangeRate={activeRate}
            rateUpdatedAt={fxInfo?.date}
          />

          <Card className={`p-5 sm:p-6 ${withinBudget ? "border-brand-200" : "border-amber-300"}`}>
            <div className={`rounded-xl p-4 ${withinBudget ? "bg-brand-50" : "bg-amber-50"}`}>
              <Badge variant={withinBudget ? "brand" : "warning"}>
                {comparison.feasibility_status === "tight"
                  ? "Budget tight"
                  : withinBudget
                  ? "Feasible within budget"
                  : "Insufficient budget"}
              </Badge>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500">Group budget</p>
                  <p className="mt-1 font-bold text-charcoal">
                    {formatINR(comparison.user_budget)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">
                    {withinBudget ? "Remaining buffer" : "Shortfall"}
                  </p>
                  <p
                    className={`mt-1 font-bold ${
                      withinBudget ? "text-brand-700" : "text-amber-800"
                    }`}
                  >
                    {formatINR(Math.abs(comparison.difference || 0))}
                  </p>
                </div>
                {comparison.per_person_budget != null && (
                  <>
                    <div>
                      <p className="text-slate-500">Per person budget</p>
                      <p className="mt-1 font-semibold text-charcoal">
                        {formatINR(comparison.per_person_budget)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Per person est.</p>
                      <p className="mt-1 font-semibold text-charcoal">
                        {formatINR(comparison.per_person_estimated)}
                      </p>
                    </div>
                  </>
                )}
              </div>
              {comparison.warning && (
                <p className="mt-3 text-sm leading-relaxed text-amber-900">{comparison.warning}</p>
              )}
            </div>
            {comparison.cheaper_alternatives?.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold text-charcoal">Actionable cost-saving options</h3>
                <ul className="mt-2 space-y-2">
                  {comparison.cheaper_alternatives.map((alternative, index) => (
                    <li key={index} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                      {alternative}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <RealPlacesCards itinerary={itinerary} />

          {itinerary.accommodation_suggestions?.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal">
                <BedDouble className="h-5 w-5 text-teal-600" aria-hidden="true" />
                Accommodation suggestions
              </h2>
              <ul className="mt-3 space-y-2.5">
                {itinerary.accommodation_suggestions.map((item, idx) => (
                  <li key={idx} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                    {item}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {itinerary.travel_tips?.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-charcoal">Travel tips</h2>
              <ul className="mt-4 space-y-3">
                {itinerary.travel_tips.map((tip, index) => (
                  <li key={index} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                    {tip}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500">
            {itinerary.disclaimer || "All costs are approximate estimates, not live prices."}
          </p>
        </aside>
      </div>
    </div>
  );
}
