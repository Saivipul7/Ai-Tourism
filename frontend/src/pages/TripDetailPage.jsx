import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Printer, Sparkles, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { getErrorMessage } from "../api/errors";
import { fetchWeather, geocodePlace } from "../api/services";
import { deleteTrip, getTrip, updateTrip } from "../api/trips";
import MapView from "../components/destinations/MapView";
import WeatherCard from "../components/external/WeatherCard";
import {
  BudgetBreakdown,
  DataFreshnessBar,
  ItineraryView,
  RealPlacesCards,
  TransportPlanCard,
  extractItineraryMapMarkers,
  recalculateItineraryTransportMode,
} from "../components/itinerary";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import Modal from "../components/ui/Modal";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../utils/formatters";

function formatPreference(value) {
  if (!value) return "Not specified";
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTripDates(startDate, duration) {
  if (!startDate) return null;

  const start = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return startDate;

  const formatDate = (date) =>
    date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const days = Number(duration);
  if (!Number.isInteger(days) || days < 1) return formatDate(start);

  const end = new Date(start);
  end.setDate(end.getDate() + days - 1);
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [coords, setCoords] = useState(null);
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const loadTrip = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotFound(false);
    try {
      const data = await getTrip(id);
      setTrip(data);
      let lat = data.destination_detail?.latitude;
      let lng = data.destination_detail?.longitude;
      const destLabel = data.destination_detail?.name || data.destination_text;
      if ((lat === null || lat === undefined) && destLabel) {
        try {
          const geo = await geocodePlace(destLabel);
          const first = (geo.results || [])[0];
          if (first) {
            lat = first.latitude;
            lng = first.longitude;
          }
        } catch {
          lat = null;
        }
      }
      if (lat !== null && lat !== undefined && lng !== null && lng !== undefined) {
        setCoords({ lat: Number(lat), lng: Number(lng) });
      }
      if (destLabel) {
        setWeatherLoading(true);
        fetchWeather({
          lat,
          lon: lng,
          destination: destLabel,
          startDate: data.start_date || undefined,
          endDate: data.end_date || undefined,
        })
          .then((w) => setWeather(w))
          .catch(() => setWeather(null))
          .finally(() => setWeatherLoading(false));
      }
    } catch (err) {
      const status = err?.response?.status;
      setNotFound(status === 403 || status === 404);
      setError(
        status === 403 || status === 404
          ? "This trip may not exist or you may not have permission to view it."
          : getErrorMessage(err, "Could not load this trip.")
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  const handleDelete = async () => {
    if (!trip) return;
    setDeleting(true);
    try {
      await deleteTrip(trip.id);
      showToast("Trip deleted", "success");
      navigate("/trips", { replace: true });
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete this trip."), "error");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const handleSelectTransportMode = async (mode) => {
    if (!trip?.itinerary) return;
    const updatedItinerary = recalculateItineraryTransportMode(trip.itinerary, mode);
    const prevTrip = trip;
    setTrip((curr) => ({
      ...curr,
      preferred_transport: mode,
      itinerary: updatedItinerary,
      estimated_cost: updatedItinerary.estimated_total,
      is_within_budget: Boolean(updatedItinerary.budget_comparison?.within_budget),
    }));
    try {
      const saved = await updateTrip(trip.id, {
        preferred_transport: mode,
        itinerary: updatedItinerary,
        estimated_cost: updatedItinerary.estimated_total,
        is_within_budget: Boolean(updatedItinerary.budget_comparison?.within_budget),
      });
      setTrip(saved);
      showToast(`Updated travel mode to ${mode.toUpperCase()}`, "success");
    } catch (err) {
      setTrip(prevTrip);
      showToast(getErrorMessage(err, "Could not update travel mode."), "error");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <ErrorState
          title={notFound ? "Trip not found" : "Unable to open trip"}
          message={error}
          onRetry={notFound ? null : loadTrip}
        />
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => navigate("/trips")}>
            <ArrowLeft className="h-4 w-4" />
            Back to My Trips
          </Button>
        </div>
      </div>
    );
  }

  if (!trip) return null;

  const itinerary = trip.itinerary || {};
  const destination =
    trip.destination_detail?.name || trip.destination_text || "Saved trip";
  const preferences = [
    ...(trip.starting_location ? [["Starting location", trip.starting_location]] : []),
    ["Destination", destination],
    ...(trip.start_date
      ? [["Dates", formatTripDates(trip.start_date, trip.duration)]]
      : []),
    ["Duration", `${trip.duration} days`],
    [
      "Travelers",
      trip.adults
        ? `${trip.adults} adult(s)${trip.children ? `, ${trip.children} child(ren)` : ""} (${formatPreference(trip.travel_type)})`
        : trip.travelers,
    ],
    [
      "Budget",
      `${formatINR(trip.budget)}${trip.budget_type === "per_person" ? " (Per Person)" : " (Group)"}`,
    ],
    [
      "Interests",
      Array.isArray(trip.interests) && trip.interests.length
        ? trip.interests.map(formatPreference).join(", ")
        : "Not specified",
    ],
    ["Pace & style", `${formatPreference(trip.travel_pace || "balanced")} • ${formatPreference(trip.travel_style)}`],
    ["Food preference", formatPreference(trip.food_preference || "any")],
    ["Transport", formatPreference(trip.preferred_transport || "any")],
    ["Accommodation", formatPreference(trip.accommodation_preference)],
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate("/trips")}>
          <ArrowLeft className="h-4 w-4" />
          Back to My Trips
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              navigate("/assistant", {
                state: { itinerary, tripId: trip.id },
              })
            }
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Ask Assistant about this trip
          </Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </div>
      </div>

      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-3">
              {trip.generated_by === "ai" ? (
                <Badge variant="accent"><Sparkles className="h-3 w-3" />AI generated</Badge>
              ) : (
                <Badge variant="neutral">Offline planner</Badge>
              )}
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">{destination}</h1>
            {itinerary.summary && (
              <p className="mt-3 max-w-3xl leading-relaxed text-slate-600">{itinerary.summary}</p>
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
          <ItineraryView
            itinerary={itinerary}
            emptyMessage="No itinerary details were stored for this trip."
          />
          <WeatherCard
            weather={weather}
            loading={weatherLoading}
            title={`Weather Outlook for ${destination}`}
          />
          {coords && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-charcoal">Destination Map</h2>
              <MapView
                latitude={coords.lat}
                longitude={coords.lng}
                name={destination}
                subtitle="Saved trip destination & planned stops"
                markers={extractItineraryMapMarkers(itinerary)}
                zoom={11}
              />
            </div>
          )}
        </div>
        <aside className="space-y-6 lg:col-span-4">
          <Card className="p-5 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">Trip preferences</h2>
            <dl className="mt-4 space-y-4">
              {preferences.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <BudgetBreakdown
            breakdown={itinerary.budget_breakdown || {}}
            detailedBreakdown={itinerary.detailed_budget_breakdown}
            estimatedTotal={trip.estimated_cost}
            perPersonEstimated={itinerary.budget_comparison?.per_person_estimated}
            costAssumptions={itinerary.cost_assumptions}
          />
          <Card className="p-5 sm:p-6">
            <Badge variant={trip.is_within_budget ? "brand" : "warning"}>
              {trip.is_within_budget ? "Within budget" : "Over budget"}
            </Badge>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-slate-500">Group budget</p>
                <p className="mt-1 font-bold text-slate-900">
                  {formatINR(itinerary.budget_comparison?.user_budget || trip.budget)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Estimated cost (approx.)</p>
                <p className="mt-1 font-bold text-slate-900">{formatINR(trip.estimated_cost)}</p>
              </div>
            </div>
            {itinerary.budget_comparison?.warning && (
              <p className="mt-3 text-xs leading-relaxed text-amber-800">
                {itinerary.budget_comparison.warning}
              </p>
            )}
          </Card>

          <RealPlacesCards itinerary={itinerary} />
        </aside>
      </div>

      <Modal
        isOpen={confirmDelete}
        onClose={() => {
          if (!deleting) setConfirmDelete(false);
        }}
        title="Delete saved trip?"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              Delete trip
            </Button>
          </>
        }
      >
        This will permanently delete the saved trip to <strong>{destination}</strong>.
      </Modal>
    </div>
  );
}
