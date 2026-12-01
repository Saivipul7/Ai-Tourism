import { useCallback, useEffect, useState } from "react";
import {
  Building,
  Compass,
  ExternalLink,
  HeartPulse,
  Landmark,
  MapPin,
  Phone,
  Pill,
  RefreshCw,
  ShieldAlert,
  Utensils,
} from "lucide-react";
import { getErrorMessage } from "../../api/errors";
import { fetchNearbyPlaces } from "../../api/services";
import { capitalize } from "../../utils/formatters";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Card from "../ui/Card";

const CATEGORY_TABS = [
  { value: "safety", label: "Safety & Essentials", icon: ShieldAlert },
  { value: "hospital", label: "Hospitals", icon: HeartPulse },
  { value: "police", label: "Police", icon: ShieldAlert },
  { value: "pharmacy", label: "Pharmacies", icon: Pill },
  { value: "atm", label: "ATMs", icon: Landmark },
  { value: "restaurant", label: "Restaurants", icon: Utensils },
  { value: "hotel", label: "Hotels", icon: Building },
  { value: "attraction", label: "Attractions", icon: Compass },
];

export default function NearbyPlaces({ latitude, longitude, onPlacesLoaded = null }) {
  const [category, setCategory] = useState("safety");
  const [places, setPlaces] = useState([]);
  const [source, setSource] = useState("");
  const [available, setAvailable] = useState(true);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const lat = Number(latitude);
  const lon = Number(longitude);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lon);

  const loadPlaces = useCallback(async () => {
    if (!hasCoords) return;
    setLoading(true);
    setMessage("");
    try {
      const data = await fetchNearbyPlaces({ lat, lon, category, radius: 3500 });
      setAvailable(Boolean(data.available));
      setSource(data.source || "");
      const list = data.places || [];
      setPlaces(list);
      setMessage(data.message || "");
      onPlacesLoaded?.(list);
    } catch (err) {
      setAvailable(false);
      setSource("");
      setPlaces([]);
      setMessage(getErrorMessage(err, "Unable to fetch nearby OpenStreetMap places."));
      onPlacesLoaded?.([]);
    } finally {
      setLoading(false);
    }
  }, [hasCoords, lat, lon, category, onPlacesLoaded]);

  useEffect(() => {
    loadPlaces();
  }, [loadPlaces]);

  if (!hasCoords) return null;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-charcoal">Nearby Places &amp; Safety Services</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live OpenStreetMap discovery within 3.5 km (only verified OSM fields shown)
            {source ? ` · Source: ${source}` : ""}.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadPlaces} loading={loading}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {/* Category chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {CATEGORY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = category === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => setCategory(tab.value)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 bg-canvas text-slate-700 hover:border-brand-300"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Results */}
      <div className="mt-5">
        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : !available || places.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-canvas p-4 text-sm text-slate-600">
            <span>{message || "No matching nearby places returned for this category."}</span>
            <Button variant="outline" size="sm" onClick={loadPlaces}>
              Try Again
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {places.map((place) => (
              <div
                key={place.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-charcoal">{place.name}</h3>
                    <Badge
                      variant={
                        ["hospital", "police", "pharmacy"].includes(place.category)
                          ? "warning"
                          : "teal"
                      }
                    >
                      {capitalize(place.category)}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-teal-700">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {place.distance_km} km from center
                  </p>
                  {place.address && (
                    <p className="mt-1 text-xs text-slate-500">{place.address}</p>
                  )}
                </div>

                {(place.phone || place.website) && (
                  <div className="mt-2.5 flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-xs">
                    {place.phone && (
                      <a
                        href={`tel:${place.phone}`}
                        className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        {place.phone}
                      </a>
                    )}
                    {place.website && (
                      <a
                        href={place.website}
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
        )}
      </div>
    </Card>
  );
}
