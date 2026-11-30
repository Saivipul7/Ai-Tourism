import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Calendar, MapPin, Sparkles, Wallet } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getDestination } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DestinationMap from "../components/destinations/DestinationMap";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import { DetailSkeleton } from "../components/ui/Skeleton";
import { capitalize, formatINR } from "../utils/formatters";

export default function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [destination, setDestination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDestination = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDestination(id);
      setDestination(data);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load this destination."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDestination();
  }, [loadDestination]);

  if (loading) return <DetailSkeleton />;

  if (error || !destination) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <ErrorState
          title="Destination unavailable"
          message={error || "Destination not found."}
          onRetry={loadDestination}
        />
        <div className="mt-6 text-center">
          <Link to="/explore">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" />
              Back to Explore
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const hasCoords =
    destination.latitude !== null &&
    destination.latitude !== undefined &&
    destination.longitude !== null &&
    destination.longitude !== undefined;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/explore"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore
      </Link>

      {/* Hero image */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-soft">
        <img
          src={
            destination.image_url ||
            "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80"
          }
          alt={`${destination.name}, ${destination.country}`}
          className="h-72 w-full object-cover sm:h-96"
        />
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <Badge variant="brand" className="bg-white/95 backdrop-blur-sm">
            {capitalize(destination.category)}
          </Badge>
          {destination.is_demo_data && (
            <Badge variant="neutral" className="bg-white/95 backdrop-blur-sm">
              Demo data
            </Badge>
          )}
        </div>
      </div>

      {/* Main layout */}
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
              {destination.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-500">
              <MapPin className="h-4 w-4 text-brand-600" />
              {destination.region}, {destination.country}
            </p>
          </div>

          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-900">Overview</h2>
            <p className="mt-2.5 leading-relaxed text-slate-600">{destination.description}</p>
          </Card>

          {Array.isArray(destination.attractions) && destination.attractions.length > 0 && (
            <Card className="p-6">
              <h2 className="text-lg font-bold text-slate-900">Top Attractions</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {destination.attractions.map((place) => (
                  <Badge key={place} variant="brand">
                    {place}
                  </Badge>
                ))}
              </div>
            </Card>
          )}

          {hasCoords && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Location Map</h2>
              <DestinationMap
                latitude={destination.latitude}
                longitude={destination.longitude}
                name={destination.name}
                region={destination.region}
                country={destination.country}
              />
            </div>
          )}
        </div>

        {/* Sidebar CTA */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24 space-y-5 p-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Approximate Daily Budget
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-900">
                  {formatINR(destination.estimated_budget)}
                </span>
                <span className="text-xs text-slate-500">approx. per person per day</span>
              </div>
            </div>

            <div className="space-y-3 border-y border-slate-100 py-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" />
                <div>
                  <p className="font-semibold text-slate-800">Best Season</p>
                  <p className="text-slate-600">{destination.best_season}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <div>
                  <p className="font-semibold text-slate-800">Budget Note</p>
                  <p className="text-slate-600">
                    All costs are approximate estimates, not live booking prices.
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="accent"
              size="lg"
              className="w-full"
              onClick={() =>
                navigate(`/planner?destination=${destination.id}`, {
                  state: { destination },
                })
              }
            >
              <Sparkles className="h-4 w-4" />
              Plan a trip here
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
