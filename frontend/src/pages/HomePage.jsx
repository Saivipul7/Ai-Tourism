import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Landmark,
  Map,
  MessageSquareText,
  Mountain,
  Search,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Trees,
  Umbrella,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { listDestinations } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DestinationCard from "../components/destinations/DestinationCard";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import { DestinationCardSkeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/AuthContext";
import { getRoleDashboardPath, ROLE_LABELS } from "../utils/roles";

const POPULAR_CATEGORIES = [
  {
    value: "mountain",
    label: "Mountains",
    description: "Alpine ridges, hill stations, and Himalayan passes",
    icon: Mountain,
  },
  {
    value: "beach",
    label: "Beaches",
    description: "Sun-kissed shores, islands, and coastal retreats",
    icon: Umbrella,
  },
  {
    value: "history",
    label: "Historical Places",
    description: "Royal forts, palaces, and UNESCO-era monuments",
    icon: Landmark,
  },
  {
    value: "adventure",
    label: "Adventure",
    description: "Trekking, river rafting, and outdoor thrills",
    icon: Compass,
  },
  {
    value: "religious",
    label: "Religious Tourism",
    description: "Sacred ghats, temples, and spiritual heritage",
    icon: SunMedium,
  },
  {
    value: "nature",
    label: "Nature & Wildlife",
    description: "National parks, backwaters, and scenic trails",
    icon: Trees,
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: SlidersHorizontal,
    title: "Share your route & budget",
    description:
      "Choose your starting point, destination, travel dates, group size, and total INR budget.",
  },
  {
    step: "02",
    icon: Sparkles,
    title: "AI builds your day-by-day plan",
    description:
      "Gemini AI crafts a tailored morning-to-evening schedule with automatic offline fallback reliability.",
  },
  {
    step: "03",
    icon: Wallet,
    title: "Inspect maps, weather & save",
    description:
      "Check live Open-Meteo forecasts, explore nearby essentials on OpenStreetMap, refine via chat, and save.",
  },
];

const BENEFITS = [
  {
    icon: Wallet,
    title: "Transparent Budget Checks",
    description:
      "Server-verified cost breakdowns compare transport, stay, food, and activities against your INR budget.",
  },
  {
    icon: Map,
    title: "Maps, Weather & Safety Nearby",
    description:
      "Built-in OpenStreetMap views, Open-Meteo forecasts, and Overpass nearby hospitals, police, and ATMs.",
  },
  {
    icon: MessageSquareText,
    title: "Conversational Refinement",
    description:
      "Chat with the AI Travel Assistant to swap activities, lower costs, or get packing guidance anytime.",
  },
];

const FEATURED_EXPERIENCES = [
  {
    title: "Coastal Heritage & Spice Trails",
    region: "Goa & Kerala",
    category: "beach",
    summary: "Blend quiet morning shoreline walks with regional spice kitchens and sunset cruises.",
  },
  {
    title: "Royal Rajputana Architecture Loop",
    region: "Jaipur & Udaipur",
    category: "history",
    summary: "Pair hilltop fort explorations with lakeside heritage walks and traditional bazaars.",
  },
  {
    title: "Himalayan Valleys & River Adventures",
    region: "Manali, Shimla & Rishikesh",
    category: "mountain",
    summary: "Experience pine forest trails, mountain cafes, and riverfront evening rituals.",
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { role, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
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

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/explore?search=${encodeURIComponent(q)}` : "/explore");
  };

  return (
    <div>
      {(role === "admin" || role === "business_owner") && (
        <div className="border-b border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-charcoal">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-6 lg:px-8">
            <span>
              Signed in as <strong>{user?.username}</strong> ({ROLE_LABELS[role]}).
            </span>
            <Link
              to={getRoleDashboardPath(role)}
              className="inline-flex items-center gap-1 font-bold text-teal-800 hover:underline"
            >
              Open {role === "admin" ? "Admin Console" : "Business Dashboard"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-brand-900 text-white">
        <img
          src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=80"
          alt="Scenic mountain lake landscape"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl space-y-6">
    

            <div className="inline-flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm">
              <img
                src="https://media.craiyon.com/2025-04-15/zWdr9HN_RoelgNCpJmLQVg.webp"
                alt="Dora — The Explorer logo"
                className="h-9 w-9 rounded-xl object-cover shadow-sm"
              />
              <div>
                <p className="text-sm font-extrabold leading-tight text-white">Dora</p>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-200">
                  The Explorer
                </p>
              </div>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Discover More. Travel Smarter.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-100 sm:text-lg">
              Dora — The Explorer turns your budget, dates, and travel interests into structured day-by-day
              itineraries—complete with live destination weather, OpenStreetMap discovery, and
              conversational AI refinements.
            </p>

            {/* Destination Search Interface */}
            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col gap-2.5 rounded-2xl bg-white p-2 shadow-soft sm:flex-row sm:items-center"
              role="search"
              aria-label="Search destinations"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search a destination, state, or experience (e.g. Jaipur, Ladakh, Goa)..."
                  aria-label="Search destination"
                  className="w-full rounded-xl bg-transparent py-2.5 pl-10 pr-3 text-sm text-charcoal placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" size="md" className="flex-1 sm:flex-initial">
                  Search
                </Button>
                <Link to="/planner" className="flex-1 sm:flex-initial">
                  <Button type="button" variant="accent" size="md" className="w-full">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Plan Your Trip
                  </Button>
                </Link>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs font-medium text-brand-100">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                INR Budget Reconciliation
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                Live Open-Meteo Weather
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
                OpenStreetMap &amp; Nearby Safety
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Travel Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Travel by interest
            </p>
            <h2 className="mt-1 text-2xl font-bold text-charcoal sm:text-3xl">
              Popular travel categories
            </h2>
          </div>
          <Link to="/explore">
            <Button variant="outline" size="sm">
              Browse all
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link key={cat.value} to={`/explore?category=${cat.value}`} className="group block">
                <Card hover className="flex h-full items-start gap-4 p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-bold text-charcoal group-hover:text-brand-700">
                      {cat.label}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{cat.description}</p>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Destinations */}
      <section className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Featured destinations
              </p>
              <h2 className="mt-1 text-2xl font-bold text-charcoal sm:text-3xl">
                Popular places to start planning
              </h2>
            </div>
            <Link to="/explore">
              <Button variant="outline" size="sm">
                View all destinations
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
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

      {/* How Dora Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">How it works</p>
          <h2 className="mt-1 text-2xl font-bold text-charcoal sm:text-3xl">
            From preferences to a complete travel plan
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-2xl font-extrabold text-slate-200">{item.step}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-charcoal">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Benefits + Featured Experiences */}
      <section className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Why Dora — The Explorer
                </p>
                <h2 className="mt-1 text-2xl font-bold text-charcoal sm:text-3xl">
                  Built for real-world travel clarity
                </h2>
              </div>

              <div className="space-y-4">
                {BENEFITS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Card key={item.title} className="flex items-start gap-4 p-5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-charcoal">{item.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-slate-600">
                          {item.description}
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            <div className="space-y-6 lg:col-span-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-accent-600">
                  Featured experiences
                </p>
                <h2 className="mt-1 text-2xl font-bold text-charcoal sm:text-3xl">
                  Curated trip inspirations
                </h2>
              </div>

              <div className="space-y-4">
                {FEATURED_EXPERIENCES.map((exp) => (
                  <Card key={exp.title} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-charcoal">{exp.title}</h3>
                      <Badge variant="brand">{exp.region}</Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{exp.summary}</p>
                    <Link
                      to={`/explore?category=${exp.category}`}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-brand-700"
                    >
                      Explore matching destinations
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
