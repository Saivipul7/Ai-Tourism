import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Building2, Calendar, ExternalLink, MapPin, Phone, Sparkles, Wallet } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { listPublicBusinesses } from "../api/businesses";
import { getDestination } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import { fetchWeather } from "../api/services";
import MapView from "../components/destinations/MapView";
import NearbyPlaces from "../components/external/NearbyPlaces";
import WeatherCard from "../components/external/WeatherCard";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ErrorState from "../components/ui/ErrorState";
import { DetailSkeleton } from "../components/ui/Skeleton";
import { capitalize, formatINR } from "../utils/formatters";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80";

export default function DestinationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [destination, setDestination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [imgSrc, setImgSrc] = useState(FALLBACK_IMAGE);

  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [nearbyMarkers, setNearbyMarkers] = useState([]);
  const [businesses, setBusinesses] = useState([]);

  const loadDestination = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDestination(id);
      setDestination(data);
      setImgSrc(data.image_url || FALLBACK_IMAGE);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load this destination."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDestination();
  }, [loadDestination]);

  const loadWeather = useCallback(async (destObj) => {
    if (!destObj) return;
    setWeatherLoading(true);
    setWeatherError("");
    try {
      const data = await fetchWeather({
        lat: destObj.latitude,
        lon: destObj.longitude,
        destination: destObj.name,
      });
      setWeather(data);
    } catch (err) {
      setWeatherError(getErrorMessage(err, "Weather service could not be reached."));
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    if (destination) {
      loadWeather(destination);
      listPublicBusinesses({ destination: destination.id })
        .then((res) => setBusinesses(res.results || []))
        .catch(() => setBusinesses([]));
    }
  }, [destination, loadWeather]);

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
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Explore
      </Link>

      {/* Hero image */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-soft">
        <img
          src={imgSrc}
          alt={`${destination.name}, ${destination.country}`}
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE) setImgSrc(FALLBACK_IMAGE);
          }}
          className="h-72 w-full object-cover sm:h-96"
        />
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <Badge variant="brand" className="bg-white/95 backdrop-blur-sm">
            {capitalize(destination.category)}
          </Badge>
          {destination.is_demo_data && (
            <Badge variant="neutral" className="bg-white/95 backdrop-blur-sm">
              Curated destination
            </Badge>
          )}
        </div>
      </div>

      {/* Main layout */}
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div>
            <h1 className="text-3xl font-extrabold text-charcoal sm:text-4xl">
              {destination.name}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-500">
              <MapPin className="h-4 w-4 text-teal-600" aria-hidden="true" />
              {destination.region}, {destination.country}
            </p>
          </div>

          <Card className="p-6">
            <h2 className="text-lg font-bold text-charcoal">Overview</h2>
            <p className="mt-2.5 leading-relaxed text-slate-600">{destination.description}</p>
          </Card>

          {Array.isArray(destination.attractions) && destination.attractions.length > 0 && (
            <Card className="p-6">
              <h2 className="text-lg font-bold text-charcoal">Top Attractions</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {destination.attractions.map((place) => (
                  <Badge key={place} variant="teal">
                    {place}
                  </Badge>
                ))}
              </div>
            </Card>
          )}

          <WeatherCard
            weather={weather}
            loading={weatherLoading}
            error={weatherError}
            onRetry={() => loadWeather(destination)}
          />

          {hasCoords && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-charcoal">Interactive OpenStreetMap View</h2>
              <MapView
                latitude={destination.latitude}
                longitude={destination.longitude}
                name={destination.name}
                subtitle={`${destination.region}, ${destination.country}`}
                markers={nearbyMarkers}
                zoom={12}
              />
            </div>
          )}

          {hasCoords && (
            <NearbyPlaces
              latitude={destination.latitude}
              longitude={destination.longitude}
              onPlacesLoaded={handlePlacesLoaded}
            />
          )}

          {businesses.length > 0 && (
            <Card className="p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-brand-700" aria-hidden="true" />
                <h2 className="text-lg font-bold text-charcoal">
                  Approved Local Tourism Businesses
                </h2>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {businesses.map((biz) => (
                  <div
                    key={biz.id}
                    className="rounded-xl border border-slate-200 bg-canvas p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-charcoal">{biz.name}</h3>
                      <Badge variant="brand">{biz.category.replace("_", " ")}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {biz.city}
                      {biz.price_range ? ` · ${biz.price_range}` : ""}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{biz.description}</p>
                    {(biz.phone || biz.website) && (
                      <div className="mt-3 flex flex-wrap gap-3 text-xs">
                        {biz.phone && (
                          <a
                            href={`tel:${biz.phone}`}
                            className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                          >
                            <Phone className="h-3 w-3" aria-hidden="true" />
                            {biz.phone}
                          </a>
                        )}
                        {biz.website && (
                          <a
                            href={biz.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline"
                          >
                            Website
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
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
                <span className="text-2xl font-extrabold text-charcoal">
                  {formatINR(destination.estimated_budget)}
                </span>
                <span className="text-xs text-slate-500">approx. per person / day</span>
              </div>
            </div>

            <div className="space-y-3 border-y border-slate-100 py-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-accent-500" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-charcoal">Best Season</p>
                  <p className="text-slate-600">{destination.best_season}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-charcoal">Budget Note</p>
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
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Plan Your Trip Here
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
