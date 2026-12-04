import { CheckCircle2, Clock, ExternalLink, MapPin, Navigation } from "lucide-react";
import Badge from "../ui/Badge";
import { formatINR, capitalize } from "../../utils/formatters";

export default function ActivityItem({ activity }) {
  const hasCoords =
    Number.isFinite(Number(activity.latitude)) && Number.isFinite(Number(activity.longitude));
  const isVerified = Boolean(activity.is_verified_place);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="font-bold text-slate-900">{activity.name}</h4>
            {isVerified ? (
              <span
                title={`Verified via ${activity.source || "OpenStreetMap"}`}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
              >
                <CheckCircle2 className="h-3 w-3" />
                Verified place
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                General suggestion
              </span>
            )}
          </div>
        </div>
        <span className="whitespace-nowrap rounded-md bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-700">
          {Number(activity.estimated_cost || 0) === 0
            ? "Free / ₹0 (Est.)"
            : `Est. ${formatINR(activity.estimated_cost)}`}
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-slate-600">{activity.description}</p>

      {activity.reason && (
        <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
          <span className="font-semibold text-charcoal">Why this fits:</span> {activity.reason}
        </p>
      )}

      {activity.address && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span>{activity.address}</span>
        </p>
      )}

      {Number(activity.distance_from_previous_km) > 0 && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
          <Navigation className="h-3 w-3 shrink-0 text-brand-600" />
          <span>
            ~{activity.distance_from_previous_km} km (~{activity.travel_time_minutes || 10} min) from previous stop
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge variant="neutral">{capitalize(activity.category)}</Badge>
        {activity.time_slot && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3 w-3" />
            {capitalize(activity.time_slot)}
          </span>
        )}
        {activity.suggested_duration_hours && (
          <span className="text-xs text-slate-500">• ~{activity.suggested_duration_hours} hrs</span>
        )}
        {hasCoords && (
          <a
            href={`https://www.openstreetmap.org/?mlat=${activity.latitude}&mlon=${activity.longitude}#map=16/${activity.latitude}/${activity.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
          >
            Map ({Number(activity.latitude).toFixed(3)}, {Number(activity.longitude).toFixed(3)})
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {activity.website && (
          <a
            href={activity.website}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
          >
            Website <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </article>
  );
}
