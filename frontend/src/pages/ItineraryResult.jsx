import { ArrowLeft, Bookmark, Printer, Sparkles } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { BudgetBreakdown, ItineraryView } from "../components/itinerary";
import { useToast } from "../context/ToastContext";
import { saveTrip as saveTripApi } from "../api/trips";
import { getErrorMessage } from "../api/errors";
import { useAuth } from "../context/AuthContext";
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
  const { showToast } = useToast();
  const { isAuthenticated } = useAuth();
  const [saving, setSaving] = useState(false);
  const itinerary = location.state?.itinerary || readStoredItinerary();
  const plannerValues = location.state?.plannerValues;

  if (!itinerary) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Card className="p-8">
          <h1 className="text-2xl font-bold text-slate-900">No itinerary to display</h1>
          <p className="mt-2 text-sm text-slate-600">Generate a trip first to see your itinerary.</p>
          <div className="mt-6">
            <Button variant="primary" onClick={() => navigate("/planner")}>Open Trip Planner</Button>
          </div>
        </Card>
      </div>
    );
  }

  const comparison = itinerary.budget_comparison || {};
  const withinBudget = comparison.within_budget !== false;
  const storedValues = (() => {
    if (plannerValues) return plannerValues;
    try {
      return JSON.parse(sessionStorage.getItem("tripwise_planner_values"));
    } catch {
      return null;
    }
  })();

  const regenerate = () => {
    navigate("/planner", { state: { plannerValues: storedValues } });
  };

  const saveTrip = async () => {
    if (!storedValues) {
      showToast("Trip details are unavailable.", "error");
      return;
    }
    if (!isAuthenticated) {
      navigate("/login", { state: { from: location } });
      return;
    }

    const payload = {
      duration: Number(storedValues.duration),
      budget: Number(storedValues.budget),
      travelers: Number(storedValues.travelers),
      interests: storedValues.interests || [],
      travel_style: storedValues.travelStyle || "standard",
      accommodation_preference: storedValues.accommodation || "any",
      itinerary,
      estimated_cost: itinerary.estimated_total,
      is_within_budget: withinBudget,
      generated_by: itinerary.generated_by === "ai" ? "ai" : "fallback",
      destination_text: itinerary.destination,
    };
    if (storedValues.destinationMode === "select" && storedValues.destinationId) {
      payload.destination = Number(storedValues.destinationId);
    }
    if (storedValues.startDate) payload.start_date = storedValues.startDate;

    setSaving(true);
    try {
      await saveTripApi(payload);
      showToast("Trip saved to My Trips", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save this trip."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate("/planner")}>
          <ArrowLeft className="h-4 w-4" />
          Back to planner
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={regenerate}>Regenerate</Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button variant="accent" onClick={saveTrip} loading={saving}>
            <Bookmark className="h-4 w-4" />
            Save Trip
          </Button>
        </div>
      </div>

      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-3">
              {itinerary.generated_by === "ai" ? (
                <Badge variant="accent"><Sparkles className="h-3 w-3" />AI generated</Badge>
              ) : (
                <Badge variant="neutral">Offline planner</Badge>
              )}
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">{itinerary.destination}</h1>
            <p className="mt-3 max-w-3xl leading-relaxed text-slate-600">{itinerary.summary}</p>
          </div>
          <div className="flex gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Duration</p>
              <p className="mt-1 font-bold text-slate-900">{itinerary.days?.length || 0} days</p>
            </div>
            <div className="rounded-xl bg-slate-50 px-4 py-3 text-center">
              <p className="text-xs text-slate-500">Travelers</p>
              <p className="mt-1 font-bold text-slate-900">{storedValues?.travelers || "-"}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <ItineraryView itinerary={itinerary} />
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <BudgetBreakdown
            breakdown={itinerary.budget_breakdown}
            estimatedTotal={itinerary.estimated_total}
          />

          <Card className={`p-5 sm:p-6 ${withinBudget ? "border-emerald-200" : "border-amber-300"}`}>
            <div className={`rounded-xl p-4 ${withinBudget ? "bg-emerald-50" : "bg-amber-50"}`}>
              <Badge variant={withinBudget ? "accent" : "warning"}>
                {withinBudget ? "Within budget" : "Over budget"}
              </Badge>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500">Your budget</p>
                  <p className="mt-1 font-bold text-slate-900">{formatINR(comparison.user_budget)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Difference</p>
                  <p className={`mt-1 font-bold ${withinBudget ? "text-emerald-700" : "text-amber-800"}`}>
                    {formatINR(comparison.difference)}
                  </p>
                </div>
              </div>
              {comparison.warning && (
                <p className="mt-3 text-sm leading-relaxed text-amber-900">{comparison.warning}</p>
              )}
            </div>
            {!withinBudget && comparison.cheaper_alternatives?.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold text-slate-900">Cheaper alternatives</h3>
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

          {itinerary.travel_tips?.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Travel tips</h2>
              <ul className="mt-4 space-y-3">
                {itinerary.travel_tips.map((tip, index) => (
                  <li key={index} className="flex gap-2 text-sm leading-relaxed text-slate-600">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    {tip}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>

      <Card className="mt-6 border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-600">
        {itinerary.disclaimer || "Costs are approximate estimates, not live prices."}
      </Card>
    </div>
  );
}
