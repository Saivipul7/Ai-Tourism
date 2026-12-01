import { useState } from "react";
import { ArrowRight, Calendar, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { capitalize, formatINR } from "../../utils/formatters";
import Badge from "../ui/Badge";
import Card from "../ui/Card";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80";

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

  const [imgSrc, setImgSrc] = useState(image_url || FALLBACK_IMAGE);

  return (
    <Card hover className="group flex h-full flex-col overflow-hidden">
      <Link to={`/destinations/${id}`} className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-200">
        <img
          src={imgSrc}
          alt={`${name} in ${region}, ${country}`}
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE) setImgSrc(FALLBACK_IMAGE);
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant="brand" className="bg-white/95 backdrop-blur-sm">
            {capitalize(category)}
          </Badge>
          {is_demo_data && (
            <Badge variant="neutral" className="bg-white/90 text-slate-600 backdrop-blur-sm">
              Curated
            </Badge>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div>
          <Link to={`/destinations/${id}`}>
            <h3 className="text-lg font-bold text-charcoal transition-colors group-hover:text-brand-700">
              {name}
            </h3>
          </Link>
          <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />
            {region}, {country}
          </p>
        </div>

        <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-base font-extrabold text-charcoal">
              {formatINR(estimated_budget)}
            </span>
            <span className="text-xs text-slate-500">approx. / person / day</span>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-accent-500" aria-hidden="true" />
            Best season: <span className="font-medium text-slate-700">{best_season}</span>
          </p>
          <Link
            to={`/destinations/${id}`}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50/70 px-3.5 py-2 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-600 hover:text-white"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
