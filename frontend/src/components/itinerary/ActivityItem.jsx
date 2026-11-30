import { Clock } from "lucide-react";
import Badge from "../ui/Badge";
import { formatINR, capitalize } from "../../utils/formatters";

export default function ActivityItem({ activity }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-bold text-slate-900">{activity.name}</h4>
        <span className="whitespace-nowrap text-sm font-bold text-brand-700">
          Approx. {formatINR(activity.estimated_cost)}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{activity.description}</p>
      <div className="mt-3 flex items-center gap-2">
        <Badge variant="neutral">{capitalize(activity.category)}</Badge>
        {activity.time_slot && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3 w-3" />
            {capitalize(activity.time_slot)}
          </span>
        )}
      </div>
    </article>
  );
}
