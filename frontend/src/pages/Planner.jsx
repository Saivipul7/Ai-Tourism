import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Compass,
  LocateFixed,
  MapPin,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { listDestinations } from "../api/destinations";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import { fetchWeather, geocodePlace, reverseGeocode } from "../api/services";
import { generateTrip } from "../api/trips";
import WeatherCard from "../components/external/WeatherCard";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";

const INTERESTS = [
  "beaches",
  "mountains",
  "nature",
  "history",
  "heritage",
  "culture",
  "temples",
  "religious",
  "adventure",
  "food",
  "shopping",
  "nightlife",
  "parks",
  "lakes",
  "relaxation",
];
const TRAVEL_STYLES = ["budget", "standard", "luxury", "backpacker", "family", "relaxed", "adventure"];
const ACCOMMODATIONS = [
  { value: "any", label: "Smart Match (Based on your budget)" },
  { value: "budget", label: "Budget (Hostels / 1-2 Star)" },
  { value: "standard", label: "Standard (Mid-Range Hotels)" },
  { value: "premium", label: "Premium (4-5 Star / Resorts)" },
  { value: "hostel", label: "Hostel / Dorms" },
  { value: "homestay", label: "Homestay / Cottage" },
];
const TRANSPORTS = [
  { value: "flexible", label: "Flexible (Budget-Aware)" },
  { value: "train", label: "Train" },
  { value: "bus", label: "Bus" },
  { value: "car", label: "Car / Cab" },
  { value: "flight", label: "Flight" },
];
const TRAVEL_TYPES = [
  { value: "solo", label: "Solo" },
  { value: "couple", label: "Couple" },
  { value: "family", label: "Family" },
  { value: "friends", label: "Friends" },
  { value: "business", label: "Business" },
];
const FOOD_PREFERENCES = [
  { value: "any", label: "Any / Mixed Cuisine" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "non_vegetarian", label: "Non-Vegetarian" },
  { value: "local", label: "Local Regional Specialties" },
  { value: "budget_street", label: "Budget / Street Food" },
  { value: "jain", label: "Jain" },
  { value: "halal", label: "Halal" },
];
const TRAVEL_PACES = [
  { value: "relaxed", label: "Relaxed (~2 stops/day)" },
  { value: "balanced", label: "Balanced (~3 stops/day)" },
  { value: "packed", label: "Packed (~4 stops/day)" },
];
const STORAGE_KEY = "tripwise_planner_values";

const STEPS = [
  { id: 1, title: "Destination & Dates", icon: MapPin },
  { id: 2, title: "Group, Budget & Stay", icon: Wallet },
  { id: 3, title: "Pace, Food & Interests", icon: Compass },
];

const blankForm = {
  destinationMode: "select",
  destinationId: "",
  destinationText: "",
  startingLocation: "",
  startDate: "",
  endDate: "",
  duration: "3",
  adults: "2",
  children: "0",
  travelers: "2",
  travelType: "couple",
  budget: "",
  budgetType: "group",
  interests: [],
  travelStyle: "standard",
  preferredTransport: "flexible",
  accommodation: "any",
  foodPreference: "any",
  travelPace: "balanced",
};

function titleCase(value) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function addDaysISO(dateStr, daysCount) {
  if (!dateStr || !daysCount || daysCount < 1) return "";
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return "";
  dt.setDate(dt.getDate() + Number(daysCount) - 1);
  return dt.toISOString().slice(0, 10);
}

export default function Planner() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [destinations, setDestinations] = useState([]);
  const [destinationsLoading, setDestinationsLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState("");
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [resolvedDestCoords, setResolvedDestCoords] = useState(null);

  const initialForm = useMemo(() => {
    const restored = location.state?.plannerValues;
    let stored = null;
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    } catch {
      stored = null;
    }
    const base = { ...blankForm, ...(restored || stored || {}) };
    if (!TRANSPORTS.some((t) => t.value === base.preferredTransport)) {
      base.preferredTransport = "flexible";
    }
    if (!ACCOMMODATIONS.some((a) => a.value === base.accommodation)) {
      base.accommodation = "any";
    }
    const destinationId = searchParams.get("destination");
    if (destinationId && !restored) {
      base.destinationMode = "select";
      base.destinationId = destinationId;
    }
    if (location.state?.destination?.id && !restored) {
      base.destinationMode = "select";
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
      setProgressStep((current) => (current + 1) % 3);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [generating]);

  const updateField = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "startDate" && value && current.duration) {
        next.endDate = addDaysISO(value, Number(current.duration));
      } else if (field === "endDate" && value && current.startDate) {
        const start = new Date(`${current.startDate}T00:00:00`);
        const end = new Date(`${value}T00:00:00`);
        if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
          const diffDays = Math.round((end - start) / 86400000) + 1;
          next.duration = String(diffDays);
        }
      } else if (field === "duration" && current.startDate && Number(value) >= 1 && Number(value) <= 30) {
        next.endDate = addDaysISO(current.startDate, Number(value));
      } else if (field === "adults" || field === "children") {
        const a = Math.max(0, Number(field === "adults" ? value : current.adults || 1));
        const c = Math.max(0, Number(field === "children" ? value : current.children || 0));
        next.travelers = String(Math.max(1, a + c));
      }
      return next;
    });
    setErrors((current) => ({ ...current, [field]: undefined, travelers: undefined }));
  };

  const toggleInterest = (interest) => {
    setForm((current) => ({
      ...current,
      interests: current.interests.includes(interest)
        ? current.interests.filter((item) => item !== interest)
        : [...current.interests, interest],
    }));
  };

  const validateStep = (targetStep) => {
    const next = {};
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (targetStep === 1 || targetStep === "all") {
      if (form.destinationMode === "select" && !form.destinationId) {
        next.destination = "Please select a destination.";
      }
      if (form.destinationMode === "text" && !form.destinationText.trim()) {
        next.destination = "Please enter a destination name.";
      }
      if (form.startDate && new Date(`${form.startDate}T00:00:00`) < today) {
        next.startDate = "Start date cannot be in the past.";
      }
      if (form.startDate && form.endDate) {
        const start = new Date(`${form.startDate}T00:00:00`);
        const end = new Date(`${form.endDate}T00:00:00`);
        if (end < start) {
          next.endDate = "End date cannot be before start date.";
        } else {
          const days = Math.round((end - start) / 86400000) + 1;
          if (days > 30) {
            next.endDate = "Trip length cannot exceed 30 days.";
          }
        }
      }
      if (!Number.isInteger(Number(form.duration)) || Number(form.duration) < 1 || Number(form.duration) > 30) {
        next.duration = "Duration must be between 1 and 30 days.";
      }
    }

    if (targetStep === 2 || targetStep === "all") {
      const adultsNum = Number(form.adults);
      const childrenNum = Number(form.children || 0);
      const totalTravelers = adultsNum + childrenNum;
      if (!Number.isInteger(adultsNum) || adultsNum < 1 || adultsNum > 20) {
        next.adults = "At least 1 adult traveler (max 20) is required.";
      }
      if (!Number.isInteger(childrenNum) || childrenNum < 0 || childrenNum > 15) {
        next.children = "Children must be between 0 and 15.";
      }
      if (totalTravelers < 1 || totalTravelers > 20) {
        next.travelers = "Total travelers (adults + children) must be between 1 and 20.";
      }
      if (!form.budget || Number(form.budget) <= 0) {
        next.budget = "Budget must be greater than zero.";
      }
    }

    setErrors(next);
    return next;
  };

  const goNext = () => {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length === 0) {
      setStep((s) => Math.min(3, s + 1));
    }
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (step < 3) {
      goNext();
      return;
    }
    setRequestError("");
    const validationErrors = validateStep("all");
    if (Object.keys(validationErrors).length > 0) {
      if (
        validationErrors.destination ||
        validationErrors.startDate ||
        validationErrors.endDate ||
        validationErrors.duration
      ) {
        setStep(1);
      } else if (
        validationErrors.adults ||
        validationErrors.children ||
        validationErrors.travelers ||
        validationErrors.budget
      ) {
        setStep(2);
      }
      return;
    }

    const adultsNum = Math.max(1, Number(form.adults || 1));
    const childrenNum = Math.max(0, Number(form.children || 0));
    const payload = {
      starting_location: form.startingLocation.trim(),
      duration: Number(form.duration),
      budget: Number(form.budget),
      budget_type: form.budgetType || "group",
      adults: adultsNum,
      children: childrenNum,
      travelers: adultsNum + childrenNum,
      travel_type: form.travelType || "solo",
      interests: form.interests,
      travel_style: form.travelStyle,
      preferred_transport: form.preferredTransport,
      accommodation_preference: form.accommodation,
      food_preference: form.foodPreference || "any",
      travel_pace: form.travelPace || "balanced",
    };
    if (form.destinationMode === "select") {
      payload.destination = Number(form.destinationId);
    } else {
      payload.destination_text = form.destinationText.trim();
    }
    if (form.startDate) payload.start_date = form.startDate;
    if (form.endDate) payload.end_date = form.endDate;
    if (weather?.available && weather?.current) {
      payload.weather_context = `Current ${weather.current.description} (${weather.current.temperature}°C). ${
        (weather.suggestions || [])[0] || ""
      }`.slice(0, 480);
    }

    setGenerating(true);
    setProgressStep(0);
    try {
      const result = await generateTrip(payload);
      const savedValues = { ...form };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(savedValues));
      sessionStorage.setItem("tripwise_itinerary", JSON.stringify(result));
      navigate("/itinerary", {
        state: { itinerary: result, plannerValues: savedValues, coords: resolvedDestCoords },
      });
    } catch (err) {
      const fieldErrs = getFieldErrors(err);
      setErrors(fieldErrs);
      setRequestError(getErrorMessage(err, "We could not generate this trip."));
      if (fieldErrs.destination || fieldErrs.destination_text || fieldErrs.start_date || fieldErrs.end_date || fieldErrs.duration) {
        setStep(1);
      } else if (fieldErrs.adults || fieldErrs.children || fieldErrs.travelers || fieldErrs.budget) {
        setStep(2);
      }
    } finally {
      setGenerating(false);
    }
  };

  const progress = [
    "Analyzing your preferences",
    "Building day-by-day activities",
    "Reconciling INR budget estimates",
  ];

  const selectedDestinationObj = useMemo(
    () => destinations.find((d) => String(d.id) === String(form.destinationId)) || null,
    [destinations, form.destinationId]
  );

  const loadWeatherPreview = useCallback(
    async ({ lat, lon, destinationName }) => {
      if (!destinationName && (lat === undefined || lon === undefined)) return;
      setWeatherLoading(true);
      try {
        const data = await fetchWeather({
          lat,
          lon,
          destination: destinationName,
          startDate: form.startDate || undefined,
          endDate: form.endDate || undefined,
        });
        setWeather(data);
        if (data?.available && data.latitude && data.longitude) {
          setResolvedDestCoords({ lat: data.latitude, lng: data.longitude });
        }
      } catch {
        setWeather(null);
      } finally {
        setWeatherLoading(false);
      }
    },
    [form.startDate, form.endDate]
  );

  useEffect(() => {
    if (form.destinationMode === "select" && selectedDestinationObj) {
      setResolvedDestCoords(
        selectedDestinationObj.latitude && selectedDestinationObj.longitude
          ? {
              lat: Number(selectedDestinationObj.latitude),
              lng: Number(selectedDestinationObj.longitude),
            }
          : null
      );
      loadWeatherPreview({
        lat: selectedDestinationObj.latitude,
        lon: selectedDestinationObj.longitude,
        destinationName: selectedDestinationObj.name,
      });
    } else if (form.destinationMode === "select" && !form.destinationId) {
      setWeather(null);
      setResolvedDestCoords(null);
    }
  }, [form.destinationMode, form.destinationId, selectedDestinationObj, loadWeatherPreview]);

  const handleUseMyLocation = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Browser geolocation is not supported. Please enter your city manually.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const data = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
          if (data?.available && data.location?.name) {
            updateField("startingLocation", data.location.name);
          } else {
            setGeoError(
              data?.message || "Could not determine your city name. Please enter it manually."
            );
          }
        } catch (err) {
          setGeoError(getErrorMessage(err, "Unable to resolve your location name."));
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError("Location permission denied. Please type your starting city manually.");
        } else {
          setGeoError("Could not detect your location. Please type your starting city manually.");
        }
      },
      { timeout: 10000 }
    );
  };

  const handleLookupCustomDestination = async () => {
    const query = form.destinationText.trim();
    if (!query) return;
    setWeatherLoading(true);
    try {
      const geo = await geocodePlace(query);
      const first = (geo.results || [])[0];
      if (first) {
        setResolvedDestCoords({ lat: first.latitude, lng: first.longitude });
        await loadWeatherPreview({
          lat: first.latitude,
          lon: first.longitude,
          destinationName: first.display_name || query,
        });
      } else {
        setWeather({
          available: false,
          reason: geo.message || `Coordinates could not be resolved for '${query}'.`,
        });
      }
    } catch {
      setWeather({ available: false, reason: "Location lookup failed." });
    } finally {
      setWeatherLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">AI Trip Planner</p>
        <h1 className="mt-1 text-3xl font-extrabold text-charcoal sm:text-4xl">
          Plan your personalized journey
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Complete the 3 quick sections below and we will build a structured day-by-day itinerary.
        </p>
      </div>

      {/* Step progress indicator */}
      <nav aria-label="Planner steps" className="mb-6">
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id < step) {
                      setStep(item.id);
                    } else if (item.id > step) {
                      for (let s = 1; s < item.id; s += 1) {
                        if (Object.keys(validateStep(s)).length > 0) {
                          setStep(s);
                          return;
                        }
                      }
                      setStep(item.id);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? "border-brand-600 bg-brand-50/70 text-brand-900 shadow-card"
                      : completed
                      ? "border-teal-200 bg-white text-charcoal hover:border-brand-300"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                      active
                        ? "bg-brand-600 text-white"
                        : completed
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {completed ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Step {item.id} of 3
                    </p>
                    <p className="text-sm font-bold">{item.title}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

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
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Sparkles className="h-5 w-5 animate-pulse" />
            </span>
            <div className="flex-1">
              <p className="font-bold text-charcoal">{progress[progressStep]}...</p>
              <div className="mt-3 flex gap-2">
                {progress.map((item, index) => (
                  <span
                    key={item}
                    className={`h-1.5 flex-1 rounded-full ${
                      index <= progressStep ? "bg-brand-600" : "bg-slate-200"
                    }`}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Gemini AI or our automatic offline planner is assembling your itinerary.
              </p>
            </div>
          </div>
        </Card>
      )}

      <form onSubmit={submit} noValidate>
        <Card className="p-5 sm:p-7">
          {step === 1 && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="planner-origin" className="block text-sm font-semibold text-charcoal">
                  Starting location <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Where are you travelling from? Enter manually or use browser geolocation.
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="planner-origin"
                    type="text"
                    value={form.startingLocation}
                    onChange={(e) => {
                      setGeoError("");
                      updateField("startingLocation", e.target.value);
                    }}
                    placeholder="e.g. Bengaluru, Mumbai, New Delhi"
                    disabled={generating}
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleUseMyLocation}
                    loading={locating}
                    disabled={generating || locating}
                  >
                    <LocateFixed className="h-4 w-4 text-teal-600" aria-hidden="true" />
                    Use my location
                  </Button>
                </div>
                {geoError && (
                  <p role="alert" className="mt-1.5 text-xs text-amber-800">
                    {geoError}
                  </p>
                )}
              </div>

              <fieldset className="md:col-span-2">
                <legend className="mb-1 text-sm font-semibold text-charcoal">Destination</legend>
                <p className="mb-3 text-xs text-slate-500">
                  Pick a curated destination with map &amp; weather support or type any place.
                </p>
                <div className="mb-3 flex flex-wrap gap-2">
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
                    Enter custom destination
                  </Button>
                </div>

                {form.destinationMode === "select" ? (
                  <select
                    aria-label="Select curated destination"
                    value={form.destinationId}
                    onChange={(event) => updateField("destinationId", event.target.value)}
                    disabled={destinationsLoading || generating}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="">Select a destination</option>
                    {destinations.map((destination) => (
                      <option key={destination.id} value={destination.id}>
                        {destination.name}, {destination.region} ({destination.country})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      aria-label="Custom destination"
                      value={form.destinationText}
                      onChange={(event) => updateField("destinationText", event.target.value)}
                      placeholder="e.g. Srinagar, Coorg, or Darjeeling"
                      disabled={generating}
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleLookupCustomDestination}
                      disabled={generating || !form.destinationText.trim()}
                      loading={weatherLoading}
                    >
                      Check weather &amp; location
                    </Button>
                  </div>
                )}
                {(errors.destination || errors.destination_id || errors.destination_text) && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {errors.destination || errors.destination_id || errors.destination_text}
                  </p>
                )}
                {form.destinationMode === "select" && selectedDestinationObj && (
                  <p className="mt-2 text-xs text-teal-700">
                    Best season: {selectedDestinationObj.best_season} • Approx. daily budget: ₹
                    {Number(selectedDestinationObj.estimated_budget).toLocaleString("en-IN")}/person
                  </p>
                )}
              </fieldset>

              <div>
                <label htmlFor="planner-start" className="block text-sm font-semibold text-charcoal">
                  Travel start date <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="planner-start"
                  type="date"
                  value={form.startDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => updateField("startDate", event.target.value)}
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {(errors.startDate || errors.start_date) && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {errors.startDate || errors.start_date}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="planner-end" className="block text-sm font-semibold text-charcoal">
                  Travel end date <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="planner-end"
                  type="date"
                  value={form.endDate}
                  min={form.startDate || new Date().toISOString().slice(0, 10)}
                  onChange={(event) => updateField("endDate", event.target.value)}
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {(errors.endDate || errors.end_date) && (
                  <p className="mt-1.5 text-xs text-rose-600">{errors.endDate || errors.end_date}</p>
                )}
              </div>

              <div className="md:col-span-2">
                <label htmlFor="planner-duration" className="block text-sm font-semibold text-charcoal">
                  Duration (days)
                </label>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                  Choose between 1 and 30 days (auto-syncs when start &amp; end dates are selected).
                </p>
                <input
                  id="planner-duration"
                  type="number"
                  min="1"
                  max="30"
                  value={form.duration}
                  onChange={(event) => updateField("duration", event.target.value)}
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:max-w-xs"
                />
                {errors.duration && <p className="mt-1.5 text-xs text-rose-600">{errors.duration}</p>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6 md:grid-cols-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="planner-adults" className="block text-sm font-semibold text-charcoal">
                    Adults
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">Ages 12+</p>
                  <input
                    id="planner-adults"
                    type="number"
                    min="1"
                    max="20"
                    value={form.adults}
                    onChange={(event) => updateField("adults", event.target.value)}
                    disabled={generating}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  {errors.adults && <p className="mt-1.5 text-xs text-rose-600">{errors.adults}</p>}
                </div>
                <div>
                  <label htmlFor="planner-children" className="block text-sm font-semibold text-charcoal">
                    Children
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">Under 12 (0–15)</p>
                  <input
                    id="planner-children"
                    type="number"
                    min="0"
                    max="15"
                    value={form.children}
                    onChange={(event) => updateField("children", event.target.value)}
                    disabled={generating}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                  {errors.children && <p className="mt-1.5 text-xs text-rose-600">{errors.children}</p>}
                </div>
                {errors.travelers && (
                  <p className="col-span-2 text-xs text-rose-600">{errors.travelers}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="planner-budget" className="block text-sm font-semibold text-charcoal">
                    Trip budget (₹ INR)
                  </label>
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                    {[
                      { value: "group", label: "Entire Group" },
                      { value: "per_person", label: "Per Person" },
                    ].map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateField("budgetType", opt.value)}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          form.budgetType === opt.value
                            ? "bg-brand-600 text-white"
                            : "text-slate-600 hover:text-charcoal"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {form.budgetType === "per_person"
                    ? `Total group cap will be calculated for ${form.travelers || 1} traveler(s).`
                    : "Total budget across all adults and children."}
                </p>
                <input
                  id="planner-budget"
                  type="number"
                  min="1"
                  step="500"
                  value={form.budget}
                  onChange={(event) => updateField("budget", event.target.value)}
                  placeholder="e.g. 25000"
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {errors.budget && <p className="mt-1.5 text-xs text-rose-600">{errors.budget}</p>}
              </div>

              <div>
                <label htmlFor="planner-travel-type" className="block text-sm font-semibold text-charcoal">
                  Travel type
                </label>
                <p className="mt-0.5 text-xs text-slate-500">Helps tailor stops, room sharing, and pacing.</p>
                <select
                  id="planner-travel-type"
                  value={form.travelType}
                  onChange={(event) => updateField("travelType", event.target.value)}
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  {TRAVEL_TYPES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <span className="block text-sm font-semibold text-charcoal">
                  Preferred mode of travel
                </span>
                <p className="mt-0.5 text-xs text-slate-500">
                  Choose a specific mode or keep Flexible so we match your budget. You can also switch modes on the results page.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {TRANSPORTS.map((opt) => {
                    const active = form.preferredTransport === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={generating}
                        aria-pressed={active}
                        onClick={() => updateField("preferredTransport", opt.value)}
                        className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                          active
                            ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                            : "border-slate-300 bg-white text-slate-700 hover:border-brand-400"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-2">
                <label htmlFor="planner-accommodation" className="block text-sm font-semibold text-charcoal">
                  Accommodation preference
                </label>
                <p className="mt-0.5 text-xs text-slate-500">Guides stay recommendations and nightly room estimates.</p>
                <select
                  id="planner-accommodation"
                  value={form.accommodation}
                  onChange={(event) => updateField("accommodation", event.target.value)}
                  disabled={generating}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:max-w-md"
                >
                  {ACCOMMODATIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div className="grid gap-6 md:grid-cols-3">
                <div>
                  <label htmlFor="planner-pace" className="block text-sm font-semibold text-charcoal">
                    Travel pace
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">Stops scheduled per day.</p>
                  <select
                    id="planner-pace"
                    value={form.travelPace}
                    onChange={(event) => updateField("travelPace", event.target.value)}
                    disabled={generating}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    {TRAVEL_PACES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="planner-food" className="block text-sm font-semibold text-charcoal">
                    Food preference
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">Filters restaurant picks &amp; meal budget.</p>
                  <select
                    id="planner-food"
                    value={form.foodPreference}
                    onChange={(event) => updateField("foodPreference", event.target.value)}
                    disabled={generating}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    {FOOD_PREFERENCES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="planner-style" className="block text-sm font-semibold text-charcoal">
                    Travel style
                  </label>
                  <p className="mt-0.5 text-xs text-slate-500">Comfort level &amp; activity weighting.</p>
                  <select
                    id="planner-style"
                    value={form.travelStyle}
                    onChange={(event) => updateField("travelStyle", event.target.value)}
                    disabled={generating}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    {TRAVEL_STYLES.map((style) => (
                      <option key={style} value={style}>
                        {titleCase(style)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <fieldset>
                <legend className="mb-1 text-sm font-semibold text-charcoal">
                  Interests &amp; activities
                </legend>
                <p className="mb-3 text-xs text-slate-500">
                  Select one or more themes to personalize your daily schedule.
                </p>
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
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition ${
                          selected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:border-brand-400"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        {titleCase(interest)}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          )}

          {/* Footer actions */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
            <div>
              {step > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  disabled={generating}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
              )}
            </div>

            <div className="flex gap-2">
              {step < 3 ? (
                <Button key="planner-next-btn" type="button" variant="primary" size="lg" onClick={goNext}>
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  key="planner-submit-btn"
                  type="submit"
                  variant="accent"
                  size="lg"
                  loading={generating}
                  disabled={generating}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Generate my itinerary
                </Button>
              )}
            </div>
          </div>
        </Card>
      </form>

      {(weatherLoading || weather) && (
        <div className="mt-6">
          <WeatherCard
            weather={weather}
            loading={weatherLoading}
            title="Destination Weather Preview"
          />
        </div>
      )}
    </div>
  );
}
