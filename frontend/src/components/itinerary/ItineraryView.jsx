import Card from "../ui/Card";
import DayCard from "./DayCard";

export default function ItineraryView({ itinerary, emptyMessage = null }) {
  const days = Array.isArray(itinerary?.days) ? itinerary.days : [];

  if (!days.length && emptyMessage) {
    return <Card className="p-6 text-sm text-slate-600">{emptyMessage}</Card>;
  }

  return (
    <>
      {days.map((day) => <DayCard key={day.day} day={day} />)}
    </>
  );
}
