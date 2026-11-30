import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Compass,
  MapPin,
  MessageSquareText,
  SlidersHorizontal,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { listDestinations } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DestinationCard from "../components/destinations/DestinationCard";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import { DestinationCardSkeleton } from "../components/ui/Skeleton";

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: SlidersHorizontal,
    title: "Share your preferences",
    description:
      "Pick a destination, trip duration, total budget in INR, travelers, and travel style.",
  },
  {
    step: "02",
    icon: Sparkles,
    title: "Get a tailored itinerary",
    description:
      "Our Gemini-powered planner builds a day-by-day schedule with automatic fallback reliability.",
  },
  {
    step: "03",
    icon: Wallet,
    title: "Compare budget & save",
    description:
      "Review transparent approximate cost breakdowns, adjust via AI chat, and save to your dashboard.",
  },
];

const HIGHLIGHTS = [
  {
    icon: Compass,
    title: "Curated Discovery",
    description:
      "Explore coastal escapes, heritage cities, mountain retreats, and international hubs with transparent daily estimates.",
  },
  {
    icon: Wallet,
    title: "Budget-Aware Planning",
    description:
      "Server-verified cost breakdowns flag over-budget plans early and suggest practical, lower-cost alternatives.",
  },
  {
    icon: MessageSquareText,
    title: "Intelligent Travel Assistant",
    description:
      "Ask packing or destination questions and refine your itinerary conversationally in seconds.",
  },
];

export default function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadFeatured = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listDestinations({ page: 1 });
      setFeatured((data.results || []).slice(0, 4));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load featured destinations."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeatured();
  }, [loadFeatured]);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="brand">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Personalized Tourism Platform
            </Badge>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Your journey.{" "}
              <span className="text-brand-600">Your budget.</span>{" "}
              Your intelligent travel companion.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Plan personalized day-by-day trips around your interests, travel style, and budget.
              Compare approximate costs upfront and save your favorite itineraries in one place.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/planner">
                <Button variant="accent" size="lg">
                  <Sparkles className="h-5 w-5" />
                  Plan My Trip
                </Button>
              </Link>
              <Link to="/explore">
                <Button variant="outline" size="lg">
                  Explore Destinations
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-soft">
              <img
                src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80"
                alt="Scenic mountain lake destination"
                className="h-80 w-full object-cover sm:h-96"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-xl border border-white/40 bg-white/95 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <MapPin className="h-4 w-4 text-brand-600" />
                    Personalized Day-by-Day Plans
                  </div>
                  <Badge variant="accent">Approx. Estimates</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Built with Gemini AI and an instant deterministic fallback so planning never stalls.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
              How it works
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              From idea to itinerary in three steps
            </h2>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-2xl font-extrabold text-slate-200">{item.step}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Featured Destinations */}
      <section className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-600">
                Featured destinations
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                Popular places to start planning
              </h2>
            </div>
            <Link to="/explore">
              <Button variant="outline" size="sm">
                View all destinations
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <DestinationCardSkeleton key={i} />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadFeatured} />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((dest) => (
                <DestinationCard key={dest.id} destination={dest} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-50 text-accent-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
