import { Compass } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <Link
              to="/"
              className="flex items-center gap-2 text-base font-extrabold text-slate-900"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                <Compass className="h-4 w-4" />
              </span>
              TripWise AI
            </Link>
            <p className="mt-2 text-sm text-slate-500">
              Your journey. Your budget. Your intelligent travel companion.
            </p>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-medium text-slate-600">
            <Link to="/explore" className="hover:text-brand-600">
              Explore Destinations
            </Link>
            <Link to="/planner" className="hover:text-brand-600">
              Trip Planner
            </Link>
            <Link to="/assistant" className="hover:text-brand-600">
              Travel Assistant
            </Link>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>All trip costs shown are approximate estimates, not live booking prices.</p>
          <p>TripWise AI — Student Innovation Project</p>
        </div>
      </div>
    </footer>
  );
}
