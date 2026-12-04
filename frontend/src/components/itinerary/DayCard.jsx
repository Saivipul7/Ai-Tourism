import { useState } from "react";
import { ChevronDown, ChevronUp, Utensils } from "lucide-react";
import Card from "../ui/Card";
import Badge from "../ui/Badge";
import ActivityItem from "./ActivityItem";
import { formatINR } from "../../utils/formatters";

export default function DayCard({ day, dayExpense = null, defaultExpanded = true }) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const timeSlots = ["morning", "afternoon", "evening"];
  const activities = Array.isArray(day.activities) ? day.activities : [];

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 border-b border-slate-100 bg-brand-50/50 px-5 py-4 text-left transition-colors hover:bg-brand-50 sm:px-6"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
            {day.day}
          </span>
          <div>
            <h2 className="text-base font-bold text-charcoal sm:text-lg">{day.title}</h2>
            <p className="text-xs text-slate-500">
              {activities.length} planned {activities.length === 1 ? "stop" : "stops"}
              {dayExpense?.day_total ? ` • Day est. ${formatINR(dayExpense.day_total)}` : ""}
            </p>
          </div>
        </div>
        <span className="no-print rounded-lg p-1.5 text-slate-500">
          {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </span>
      </button>

      {expanded && (
        <div className="p-5 sm:p-6">
          <div className="grid gap-5 md:grid-cols-3">
            {timeSlots.map((slot) => {
              const slotActivities = activities.filter((activity) => activity.time_slot === slot);
              return (
                <section key={slot} aria-label={`${slot} activities`}>
                  <Badge variant="teal" className="mb-3">
                    {slot.charAt(0).toUpperCase() + slot.slice(1)}
                  </Badge>
                  <div className="space-y-3">
                    {slotActivities.length ? (
                      slotActivities.map((activity, index) => (
                        <ActivityItem key={`${slot}-${index}`} activity={activity} />
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">Flexible / free time.</p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {day.food_suggestions?.length > 0 && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-charcoal">
                <Utensils className="h-4 w-4 text-accent-500" aria-hidden="true" />
                Food suggestions
              </h3>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {day.food_suggestions.map((suggestion, index) => (
                  <li
                    key={index}
                    className="rounded-lg border border-accent-200/70 bg-accent-50 px-3 py-1.5 text-xs font-medium text-accent-700"
                  >
                    {suggestion}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
