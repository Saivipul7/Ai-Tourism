import { Calendar, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { capitalize, formatINR } from "../../utils/formatters";
import Badge from "../ui/Badge";
import Card from "../ui/Card";

export default function DestinationCard({ destination }) {
  const {
    id,
    name,
    country,
    region,
    description,
    image_url,
    estimated_budget,
    best_season,
    category,
    is_demo_data,
  } = destination;

  return (
    <Link to={`/destinations/${id}`} className="group block h-full">
      <Card hover className="flex h-full flex-col overflow-hidden">
        <div className="relative h-52 w-full overflow-hidden bg-slate-200">
          <img
            src={
              image_url ||
              "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80"
            }
            alt={`${name}, ${country}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <Badge variant="brand" className="bg-white/95 backdrop-blur-sm">
              {capitalize(category)}
            </Badge>
            {is_demo_data && (
              <Badge variant="neutral" className="bg-white/90 text-slate-600 backdrop-blur-sm">
                Demo data
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-900 group-hover:text-brand-700">
                {name}
              </h3>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-brand-600" />
                {region}, {country}
              </p>
            </div>
          </div>

          <p className="mt-3 line-clamp-2 flex-1 text-sm text-slate-600">{description}</p>

          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-base font-bold text-slate-900">
                {formatINR(estimated_budget)}
              </span>
              <span className="text-xs text-slate-500">approx. per person per day</span>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-accent-500" />
              Best season: <span className="font-medium text-slate-700">{best_season}</span>
            </p>
          </div>
        </div>
      </Card>
    </Link>
  );
}
