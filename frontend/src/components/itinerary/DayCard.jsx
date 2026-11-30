import Card from "../ui/Card";
import Badge from "../ui/Badge";
import ActivityItem from "./ActivityItem";

export default function DayCard({ day }) {
  const timeSlots = ["morning", "afternoon", "evening"];
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
            {day.day}
          </span>
          <h2 className="text-lg font-bold text-slate-900">{day.title}</h2>
        </div>
      </div>
      <div className="p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-3">
          {timeSlots.map((slot) => {
            const activities = day.activities.filter((activity) => activity.time_slot === slot);
            return (
              <section key={slot} aria-label={`${slot} activities`}>
                <Badge variant="brand" className="mb-3">
                  {slot.charAt(0).toUpperCase() + slot.slice(1)}
                </Badge>
                <div className="space-y-3">
                  {activities.length ? activities.map((activity, index) => (
                    <ActivityItem key={`${slot}-${index}`} activity={activity} />
                  )) : <p className="text-sm text-slate-500">No scheduled activity.</p>}
                </div>
              </section>
            );
          })}
        </div>
        {day.food_suggestions?.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-bold text-slate-900">Food suggestions</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {day.food_suggestions.map((suggestion, index) => (
                <li key={index} className="rounded-lg bg-accent-50 px-3 py-1.5 text-xs text-accent-600">
                  {suggestion}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
