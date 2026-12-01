import { useEffect, useState } from "react";
import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import { Maximize2, Minimize2, X } from "lucide-react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { capitalize } from "../../utils/formatters";
import Button from "../ui/Button";

// Fix default Leaflet marker icons in Vite builds
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function MapViewportUpdater({ center, markers, isFullscreen }) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
      if (isFullscreen) {
        map.scrollWheelZoom.enable();
      } else {
        map.scrollWheelZoom.disable();
      }
      const validMarkers = (markers || []).filter(
        (m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng))
      );
      if (validMarkers.length > 1) {
        const bounds = L.latLngBounds(validMarkers.map((m) => [Number(m.lat), Number(m.lng)]));
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      } else if (center && Number.isFinite(Number(center[0])) && Number.isFinite(Number(center[1]))) {
        map.setView([Number(center[0]), Number(center[1])], map.getZoom());
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [center, markers, isFullscreen, map]);

  return null;
}

export default function MapView({
  latitude,
  longitude,
  name,
  subtitle = "",
  markers = [],
  zoom = 12,
  heightClass = "h-80",
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const lat = Number(latitude);
  const lng = Number(longitude);
  const hasCenter = Number.isFinite(lat) && Number.isFinite(lng);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const normalizedMarkers = [
    ...(hasCenter
      ? [
          {
            id: "primary-center",
            lat,
            lng,
            title: name || "Selected Destination",
            subtitle,
            category: "Destination",
          },
        ]
      : []),
    ...(markers || []).filter(
      (m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng))
    ),
  ];

  if (!normalizedMarkers.length) {
    return null;
  }

  const initialCenter = hasCenter
    ? [lat, lng]
    : [Number(normalizedMarkers[0].lat), Number(normalizedMarkers[0].lng)];

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col bg-white"
          : `relative ${heightClass} w-full overflow-hidden rounded-2xl border border-slate-200 shadow-card`
      }
      role={isFullscreen ? "dialog" : undefined}
      aria-modal={isFullscreen ? "true" : undefined}
      aria-label={isFullscreen ? `${name || "Map"} full screen view` : undefined}
    >
      {isFullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div>
            <p className="text-sm font-bold text-charcoal">
              {name || "Interactive OpenStreetMap"}
            </p>
            <p className="text-xs text-slate-500">
              {subtitle ? `${subtitle} · ` : ""}
              {normalizedMarkers.length} map{" "}
              {normalizedMarkers.length === 1 ? "marker" : "markers"} · Scroll to zoom enabled
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsFullscreen(false)}
            aria-label="Exit full screen map"
          >
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
            Exit Full Screen
            <X className="ml-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          </Button>
        </div>
      )}

      {!isFullscreen && (
        <button
          type="button"
          onClick={() => setIsFullscreen(true)}
          aria-label="Open map in full screen"
          title="Open full screen"
          className="absolute right-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-charcoal shadow-sm backdrop-blur-sm transition hover:bg-brand-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          Full screen
        </button>
      )}

      <div className={isFullscreen ? "flex-1 w-full" : "h-full w-full"}>
        <MapContainer
          center={initialCenter}
          zoom={zoom}
          scrollWheelZoom={false}
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportUpdater
            center={initialCenter}
            markers={normalizedMarkers}
            isFullscreen={isFullscreen}
          />
          {normalizedMarkers.map((m, idx) => (
            <Marker key={m.id || `${m.title}-${idx}`} position={[Number(m.lat), Number(m.lng)]}>
              <Popup>
                <div className="min-w-[150px] space-y-1 text-sm">
                  {m.category && (
                    <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">
                      {capitalize(m.category)}
                    </p>
                  )}
                  <p className="font-bold text-charcoal">{m.title}</p>
                  {m.subtitle && <p className="text-xs text-slate-600">{m.subtitle}</p>}
                  {m.distance_km !== undefined && (
                    <p className="text-xs font-medium text-teal-700">{m.distance_km} km away</p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
