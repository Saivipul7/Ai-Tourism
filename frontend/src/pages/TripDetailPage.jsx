import { useEffect, useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { getTrip } from "../api/trips";
import { getErrorMessage } from "../api/errors";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import DayCard from "../components/itinerary/DayCard";
import BudgetBreakdown from "../components/itinerary/BudgetBreakdown";
import { formatINR } from "../utils/formatters";

export default function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadTrip = async () => {
    setLoading(true);
    setError("");
    try {
      setTrip(await getTrip(id));
    } catch (err) {
      setError(getErrorMessage(err, "Could not load this trip."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrip();
  }, [id]);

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
        <ErrorState title="Unable to open trip" message={error} onRetry={loadTrip} />
      </div>
    );
  }

  if (!trip) return null;

  const itinerary = trip.itinerary || {};
  const destination =
    trip.destination_detail?.name || trip.destination_text || "Saved trip";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Button variant="ghost" onClick={() => navigate("/my-trips")} className="mb-6">
        <ArrowLeft className="h-4 w-4" />
        Back to My Trips
      </Button>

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
          <div className="flex gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Duration</p>
              <p className="mt-1 font-bold text-slate-900">{trip.duration} days</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Travelers</p>
              <p className="mt-1 font-bold text-slate-900">{trip.travelers}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {(itinerary.days || []).map((day) => <DayCard key={day.day} day={day} />)}
          {!itinerary.days?.length && (
            <Card className="p-6 text-sm text-slate-600">No itinerary details were stored for this trip.</Card>
          )}
        </div>
        <aside className="space-y-6 lg:col-span-4">
          <BudgetBreakdown
            breakdown={itinerary.budget_breakdown || {}}
            estimatedTotal={trip.estimated_cost}
          />
          <Card className="p-5 sm:p-6">
            <Badge variant={trip.is_within_budget ? "brand" : "warning"}>
              {trip.is_within_budget ? "Within budget" : "Over budget"}
            </Badge>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-slate-500">User budget</p>
                <p className="mt-1 font-bold text-slate-900">{formatINR(trip.budget)}</p>
              </div>
              <div>
                <p className="text-slate-500">Estimated cost</p>
                <p className="mt-1 font-bold text-slate-900">{formatINR(trip.estimated_cost)}</p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
