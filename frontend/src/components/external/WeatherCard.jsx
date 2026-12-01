import { CloudRain, CloudSun, Droplets, Info, RefreshCw, Wind } from "lucide-react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Card from "../ui/Card";

export default function WeatherCard({
  weather,
  loading = false,
  error = "",
  onRetry = null,
  title = "Live Destination Weather",
}) {
  if (loading) {
    return (
      <Card className="p-5 sm:p-6">
        <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
        <div className="mt-4 h-20 animate-pulse rounded-xl bg-slate-100" />
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-charcoal">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
          </div>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          )}
        </div>
      </Card>
    );
  }

  if (!weather) return null;

  if (!weather.available) {
    return (
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-charcoal">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {weather.reason || "Weather data is unavailable for this location right now."}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const current = weather.current || {};
  const daily = weather.daily || [];

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CloudSun className="h-5 w-5 text-accent-500" aria-hidden="true" />
            <h2 className="text-lg font-bold text-charcoal">{title}</h2>
          </div>
          {weather.location && (
            <p className="mt-0.5 text-xs text-slate-500">
              Open-Meteo live conditions for {weather.location}
            </p>
          )}
        </div>
        <Badge variant="teal">Live Open-Meteo</Badge>
      </div>

      {/* Current conditions */}
      <div className="mt-4 grid gap-3 rounded-xl bg-canvas p-4 sm:grid-cols-4">
        <div>
          <p className="text-xs text-slate-500">Temperature</p>
          <p className="mt-1 text-2xl font-extrabold text-charcoal">
            {current.temperature !== null && current.temperature !== undefined
              ? `${Math.round(current.temperature)}°C`
              : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Condition</p>
          <p className="mt-1 text-sm font-bold text-charcoal">{current.description || "—"}</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <Wind className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" /> Wind
          </p>
          <p className="mt-1 text-sm font-bold text-charcoal">
            {current.wind_speed !== null && current.wind_speed !== undefined
              ? `${current.wind_speed} km/h`
              : "—"}
          </p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-xs text-slate-500">
            <Droplets className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" /> Humidity
          </p>
          <p className="mt-1 text-sm font-bold text-charcoal">
            {current.humidity !== null && current.humidity !== undefined
              ? `${current.humidity}%`
              : "—"}
          </p>
        </div>
      </div>

      {weather.availability_note && (
        <p className="mt-3 text-xs text-slate-500">{weather.availability_note}</p>
      )}

      {/* Daily forecast */}
      {daily.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {daily.map((day) => (
            <div
              key={day.date}
              className="rounded-xl border border-slate-200/80 bg-white p-2.5 text-center"
            >
              <p className="text-[11px] font-semibold text-slate-500">
                {new Date(`${day.date}T00:00:00`).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </p>
              <p className="mt-1 text-xs font-bold text-charcoal">
                {day.temp_max !== null ? `${Math.round(day.temp_max)}°` : "—"} /{" "}
                <span className="font-normal text-slate-500">
                  {day.temp_min !== null ? `${Math.round(day.temp_min)}°` : "—"}
                </span>
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-600" title={day.description}>
                {day.description}
              </p>
              {day.precipitation_probability !== null && (
                <p className="mt-1 inline-flex items-center justify-center gap-0.5 text-[11px] text-teal-700">
                  <CloudRain className="h-3 w-3" aria-hidden="true" />
                  {day.precipitation_probability}%
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Weather travel suggestions */}
      {weather.suggestions?.length > 0 && (
        <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
            Weather-aware packing &amp; travel tips
          </p>
          <ul className="mt-2 space-y-1.5">
            {weather.suggestions.map((tip, idx) => (
              <li key={idx} className="text-xs leading-relaxed text-slate-700">
                • {tip}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
