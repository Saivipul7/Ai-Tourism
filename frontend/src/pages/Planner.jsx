import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { listDestinations } from "../api/destinations";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import { generateTrip } from "../api/trips";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import ErrorState from "../components/ui/ErrorState";

const INTERESTS = ["beaches", "food", "nature", "adventure", "history", "culture", "shopping", "relaxation"];
const TRAVEL_STYLES = ["budget", "standard", "luxury", "backpacker", "family", "relaxed", "adventure"];
const ACCOMMODATIONS = ["hostel", "budget_hotel", "hotel", "resort", "homestay", "any"];
const STORAGE_KEY = "tripwise_planner_values";

const blankForm = {
  destinationMode: "select",
  destinationId: "",
  destinationText: "",
  startDate: "",
  duration: "3",
  travelers: "2",
  budget: "",
  interests: [],
  travelStyle: "standard",
  accommodation: "any",
};

function titleCase(value) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function Planner() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [destinations, setDestinations] = useState([]);
  const [destinationsLoading, setDestinationsLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState("");

  const initialForm = useMemo(() => {
    const restored = location.state?.plannerValues;
    let stored = null;
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    } catch {
      stored = null;
    }
    const base = { ...blankForm, ...(restored || stored || {}) };
    const destinationId = searchParams.get("destination");
    if (destinationId && !restored && !stored) {
      base.destinationId = destinationId;
    }
    if (location.state?.destination?.id && !restored && !stored) {
      base.destinationId = String(location.state.destination.id);
    }
    return base;
  }, [location.state, searchParams]);

  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  const loadDestinations = useCallback(async () => {
    setDestinationsLoading(true);
    try {
      const data = await listDestinations({ page: 1 });
      setDestinations(data.results || []);
    } catch (err) {
      setRequestError(getErrorMessage(err, "Could not load destination choices."));
    } finally {
      setDestinationsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  useEffect(() => {
    if (!generating) return;
    const timer = window.setInterval(() => {
      setProgressStep((step) => (step + 1) % 3);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [generating]);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const toggleInterest = (interest) => {
    setForm((current) => ({
      ...current,
      interests: current.interests.includes(interest)
        ? current.interests.filter((item) => item !== interest)
        : [...current.interests, interest],
    }));
  };

  const validate = () => {
    const next = {};
    if (form.destinationMode === "select" && !form.destinationId) {
      next.destination = "Please select a destination.";
    }
    if (form.destinationMode === "text" && !form.destinationText.trim()) {
      next.destination = "Please enter a destination.";
    }
    if (form.startDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (new Date(`${form.startDate}T00:00:00`) < today) {
        next.startDate = "Start date cannot be in the past.";
      }
    }
    if (!Number.isInteger(Number(form.duration)) || Number(form.duration) < 1 || Number(form.duration) > 30) {
      next.duration = "Duration must be between 1 and 30 days.";
    }
    if (!Number.isInteger(Number(form.travelers)) || Number(form.travelers) < 1 || Number(form.travelers) > 20) {
      next.travelers = "Travelers must be between 1 and 20.";
    }
    if (!form.budget || Number(form.budget) <= 0) {
      next.budget = "Budget must be greater than zero.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event?.preventDefault();
    setRequestError("");
    if (!validate()) return;

    const payload = {
      duration: Number(form.duration),
      budget: Number(form.budget),
      travelers: Number(form.travelers),
      interests: form.interests,
      travel_style: form.travelStyle,
      accommodation_preference: form.accommodation,
    };
    if (form.destinationMode === "select") {
      payload.destination = Number(form.destinationId);
    } else {
      payload.destination_text = form.destinationText.trim();
    }
    if (form.startDate) payload.start_date = form.startDate;

    setGenerating(true);
    setProgressStep(0);
    try {
      const result = await generateTrip(payload);
      const savedValues = { ...form };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(savedValues));
      sessionStorage.setItem("tripwise_itinerary", JSON.stringify(result));
      navigate("/itinerary", {
        state: { itinerary: result, plannerValues: savedValues },
      });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setRequestError(getErrorMessage(err, "We could not generate this trip."));
    } finally {
      setGenerating(false);
    }
  };

  const progress = [
    "Analyzing your preferences",
    "Building your days",
    "Estimating costs",
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">AI Trip Planner</p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900 sm:text-4xl">Design your next journey</h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Tell us what you enjoy and we will create an estimated day-by-day plan.
        </p>
      </div>

      {requestError && (
        <div className="mb-6">
          <ErrorState
            title="Trip generation failed"
            message={requestError}
            onRetry={() => submit()}
          />
        </div>
      )}

      {generating && (
        <Card className="mb-6 p-6" aria-live="polite">
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Sparkles className="h-5 w-5 animate-pulse" />
            </span>
            <div className="flex-1">
              <p className="font-bold text-slate-900">{progress[progressStep]}...</p>
              <div className="mt-3 flex gap-2">
                {progress.map((item, index) => (
                  <span
                    key={item}
                    className={`h-1.5 flex-1 rounded-full ${index <= progressStep ? "bg-brand-500" : "bg-slate-200"}`}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">This can take up to 30 seconds.</p>
            </div>
          </div>
        </Card>
      )}

      <form onSubmit={submit} noValidate>
        <Card className="p-5 sm:p-7">
          <div className="grid gap-6 md:grid-cols-2">
            <fieldset className="md:col-span-2">
              <legend className="mb-2 text-sm font-semibold text-slate-800">Destination</legend>
              <div className="mb-3 flex gap-2">
                <Button
                  type="button"
                  variant={form.destinationMode === "select" ? "primary" : "outline"}
                  size="sm"
                  onClick={() => updateField("destinationMode", "select")}
                >
                  Curated destination
                </Button>
                <Button
                  type="button"
                  variant={form.destinationMode === "text" ? "primary" : "outline"}
                  size="sm"
                  onClick={() => updateField("destinationMode", "text")}
                >
                  Enter my own
                </Button>
              </div>
              {form.destinationMode === "select" ? (
                <select
                  value={form.destinationId}
                  onChange={(event) => updateField("destinationId", event.target.value)}
                  disabled={destinationsLoading || generating}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="">Select a destination</option>
                  {destinations.map((destination) => (
                    <option key={destination.id} value={destination.id}>
                      {destination.name}, {destination.country}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={form.destinationText}
                  onChange={(event) => updateField("destinationText", event.target.value)}
                  placeholder="e.g. Srinagar or Mount Abu"
                  disabled={generating}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              )}
              {(errors.destination || errors.destination_id || errors.destination_text) && (
                <p className="mt-1.5 text-xs text-rose-600">
                  {errors.destination || errors.destination_id || errors.destination_text}
                </p>
              )}
            </fieldset>

            <label className="text-sm font-semibold text-slate-800">
              Start date <span className="font-normal text-slate-400">(optional)</span>
              <input
                type="date"
                value={form.startDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(event) => updateField("startDate", event.target.value)}
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.startDate && <span className="mt-1.5 block text-xs font-normal text-rose-600">{errors.startDate}</span>}
              {errors.start_date && <span className="mt-1.5 block text-xs font-normal text-rose-600">{errors.start_date}</span>}
            </label>

            <label className="text-sm font-semibold text-slate-800">
              Duration
              <input
                type="number"
                min="1"
                max="30"
                value={form.duration}
                onChange={(event) => updateField("duration", event.target.value)}
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.duration && <span className="mt-1.5 block text-xs font-normal text-rose-600">{errors.duration}</span>}
            </label>

            <label className="text-sm font-semibold text-slate-800">
              Travelers
              <input
                type="number"
                min="1"
                max="20"
                value={form.travelers}
                onChange={(event) => updateField("travelers", event.target.value)}
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.travelers && <span className="mt-1.5 block text-xs font-normal text-rose-600">{errors.travelers}</span>}
            </label>

            <label className="text-sm font-semibold text-slate-800">
              Total budget (INR)
              <input
                type="number"
                min="1"
                step="500"
                value={form.budget}
                onChange={(event) => updateField("budget", event.target.value)}
                placeholder="e.g. 25000"
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.budget && <span className="mt-1.5 block text-xs font-normal text-rose-600">{errors.budget}</span>}
            </label>

            <label className="text-sm font-semibold text-slate-800">
              Travel style
              <select
                value={form.travelStyle}
                onChange={(event) => updateField("travelStyle", event.target.value)}
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {TRAVEL_STYLES.map((style) => <option key={style} value={style}>{titleCase(style)}</option>)}
              </select>
            </label>

            <label className="text-sm font-semibold text-slate-800">
              Accommodation
              <select
                value={form.accommodation}
                onChange={(event) => updateField("accommodation", event.target.value)}
                disabled={generating}
                className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {ACCOMMODATIONS.map((option) => <option key={option} value={option}>{titleCase(option)}</option>)}
              </select>
            </label>

            <fieldset className="md:col-span-2">
              <legend className="mb-3 text-sm font-semibold text-slate-800">Interests</legend>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((interest) => {
                  const selected = form.interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      aria-pressed={selected}
                      disabled={generating}
                      onClick={() => toggleInterest(interest)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                        selected
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:border-brand-300"
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {titleCase(interest)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="mt-8 flex justify-end border-t border-slate-100 pt-6">
            <Button type="submit" variant="accent" size="lg" loading={generating} disabled={generating}>
              Generate my itinerary
              {!generating && <ArrowRight className="h-4 w-4" />}
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
