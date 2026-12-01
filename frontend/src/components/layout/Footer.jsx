import { Compass, Mail, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-lg font-extrabold text-charcoal"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                TripWise <span className="text-teal-600">AI</span>
              </span>
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
              Discover More. Travel Smarter. Personalized AI itineraries, real-time destination
              weather, interactive OpenStreetMap navigation, and budget transparency.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Explore</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/" className="hover:text-brand-700">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-brand-700">
                  Explore Destinations
                </Link>
              </li>
              <li>
                <Link to="/planner" className="hover:text-brand-700">
                  Plan a Trip
                </Link>
              </li>
              <li>
                <Link to="/assistant" className="hover:text-brand-700">
                  AI Travel Assistant
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Support & Info
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span>support@tripwise-ai.local</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <span>Smart Tourism Platform • India & Global</span>
              </li>
            </ul>
            <p className="mt-4 rounded-xl bg-canvas p-3 text-xs leading-relaxed text-slate-500">
              All itinerary costs shown are approximate estimates, not live booking prices. Map and
              places data &copy; OpenStreetMap contributors; weather via Open-Meteo.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} TripWise AI. Smart Personalized Tourism Platform.</p>
          <p>Built with Django REST Framework, React, Leaflet &amp; Gemini AI.</p>
        </div>
      </div>
    </footer>
  );
}
