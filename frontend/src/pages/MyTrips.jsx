import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
  CalendarClock,
  CalendarDays,
  History,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "../api/errors";
import { deleteTrip, listTrips } from "../api/trips";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ConfirmationModal from "../components/ui/ConfirmationModal";
import DashboardStatCard from "../components/ui/DashboardStatCard";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../utils/formatters";

function TripCardSkeleton() {
  return (
    <Card className="p-5">
      <div className="h-6 w-2/3 animate-pulse rounded-lg bg-slate-200" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
      </div>
      <div className="mt-5 h-10 animate-pulse rounded-xl bg-slate-100" />
    </Card>
  );
}

function getDestinationName(trip) {
  return trip.destination_detail?.name || trip.destination_text || "Custom destination";
}

function getTripTemporalStatus(trip) {
  if (!trip.start_date) return "flexible";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(`${trip.start_date}T00:00:00`);
  if (Number.isNaN(start.getTime())) return "flexible";
  return start >= today ? "upcoming" : "previous";
}

export default function MyTrips() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [budgetFilter, setBudgetFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [tripToDelete, setTripToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allTrips = [];
      let page = 1;
      let hasNextPage = true;
      while (hasNextPage) {
        const data = await listTrips({ page });
        allTrips.push(...(data.results || (Array.isArray(data) ? data : [])));
        hasNextPage = Boolean(data.next);
        page += 1;
      }
      setTrips(allTrips);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your saved trips."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const stats = useMemo(() => {
    let upcoming = 0;
    let previous = 0;
    for (const trip of trips) {
      const status = getTripTemporalStatus(trip);
      if (status === "upcoming") upcoming += 1;
      else if (status === "previous") previous += 1;
    }
    return {
      total: trips.length,
      upcoming,
      previous,
    };
  }, [trips]);

  const visibleTrips = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = trips.filter((trip) => {
      const matchesSearch =
        !normalizedSearch ||
        getDestinationName(trip).toLowerCase().includes(normalizedSearch);
      const matchesBudget =
        budgetFilter === "all" ||
        (budgetFilter === "within" && trip.is_within_budget) ||
        (budgetFilter === "over" && !trip.is_within_budget);
      const temporal = getTripTemporalStatus(trip);
      const matchesStatus = statusFilter === "all" || temporal === statusFilter;
      return matchesSearch && matchesBudget && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "cost") {
        return Number(b.estimated_cost || 0) - Number(a.estimated_cost || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [trips, search, statusFilter, budgetFilter, sortBy]);

  const confirmDelete = async () => {
    if (!tripToDelete) return;
    setDeleting(true);
    try {
      await deleteTrip(tripToDelete.id);
      setTrips((current) => current.filter((trip) => trip.id !== tripToDelete.id));
      showToast("Trip deleted", "success");
      setTripToDelete(null);
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete this trip."), "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Tourist Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-charcoal sm:text-4xl">
            Welcome back, {user?.username || "Traveller"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Review upcoming plans, past journeys, and saved AI itineraries.
          </p>
        </div>

        <Button variant="accent" onClick={() => navigate("/planner")}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Plan Your Trip
        </Button>
      </div>

      {/* Real DB stats */}
      {!error && (
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <DashboardStatCard
            label="Total Saved Trips"
            value={loading ? "—" : stats.total}
            hint="Stored in your account"
            icon={BookmarkCheck}
            tone="brand"
          />
          <DashboardStatCard
            label="Upcoming Trips"
            value={loading ? "—" : stats.upcoming}
            hint="Start date today or later"
            icon={CalendarClock}
            tone="teal"
          />
          <DashboardStatCard
            label="Previous Trips"
            value={loading ? "—" : stats.previous}
            hint="Past travel dates"
            icon={History}
            tone="accent"
          />
        </div>
      )}

      {error && (
        <ErrorState title="Unable to load trips" message={error} onRetry={loadTrips} />
      )}

      {!error && (
        <>
          <Card className="mb-6 p-4">
            <div className="grid gap-3 md:grid-cols-[minmax(200px,1fr)_160px_160px_180px]">
              <label className="relative">
                <span className="sr-only">Search by destination</span>
                <Search
                  className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search destination..."
                  className="h-10 w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm text-charcoal outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
                />
              </label>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm text-slate-700 outline-none focus:border-brand-600"
                aria-label="Filter by trip date status"
              >
                <option value="all">All dates</option>
                <option value="upcoming">Upcoming</option>
                <option value="previous">Previous</option>
                <option value="flexible">Flexible (no date)</option>
              </select>
              <select
                value={budgetFilter}
                onChange={(event) => setBudgetFilter(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm text-slate-700 outline-none focus:border-brand-600"
                aria-label="Filter by budget"
              >
                <option value="all">All budgets</option>
                <option value="within">Within budget</option>
                <option value="over">Over budget</option>
              </select>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm text-slate-700 outline-none focus:border-brand-600"
                aria-label="Sort trips"
              >
                <option value="newest">Newest saved</option>
                <option value="cost">Highest estimated cost</option>
              </select>
            </div>
          </Card>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <TripCardSkeleton key={item} />
              ))}
            </div>
          ) : visibleTrips.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={trips.length === 0 ? "No saved trips yet" : "No trips match"}
              description={
                trips.length === 0
                  ? "Create an itinerary and save it here for quick access."
                  : "Try changing your search, date, or budget filter."
              }
              action={
                trips.length === 0 ? (
                  <Button variant="accent" onClick={() => navigate("/planner")}>
                    Plan Your Trip
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visibleTrips.map((trip) => {
                const temporal = getTripTemporalStatus(trip);
                return (
                  <Card key={trip.id} hover className="flex h-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-bold text-charcoal">
                          {getDestinationName(trip)}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {trip.start_date
                            ? `Starts ${new Date(`${trip.start_date}T00:00:00`).toLocaleDateString(
                                "en-IN",
                                { day: "numeric", month: "short", year: "numeric" }
                              )}`
                            : `Saved ${new Date(trip.created_at).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}`}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant={trip.generated_by === "ai" ? "accent" : "neutral"}>
                          {trip.generated_by === "ai" ? "AI" : "Offline"}
                        </Badge>
                        {temporal !== "flexible" && (
                          <Badge variant={temporal === "upcoming" ? "teal" : "neutral"}>
                            {temporal === "upcoming" ? "Upcoming" : "Previous"}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-canvas p-3">
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Duration
                        </p>
                        <p className="mt-1 font-bold text-charcoal">{trip.duration} days</p>
                      </div>
                      <div className="rounded-xl bg-canvas p-3">
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" /> Travelers
                        </p>
                        <p className="mt-1 font-bold text-charcoal">{trip.travelers}</p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-1 text-slate-500">
                          <Wallet className="h-4 w-4" aria-hidden="true" /> Budget
                        </span>
                        <span className="font-semibold text-charcoal">{formatINR(trip.budget)}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                        <span className="text-slate-500">Estimated (approx.)</span>
                        <span className="font-bold text-charcoal">
                          {formatINR(trip.estimated_cost)}
                        </span>
                      </div>
                      <Badge variant={trip.is_within_budget ? "brand" : "warning"} className="mt-3">
                        {trip.is_within_budget ? "Within budget" : "Over budget"}
                      </Badge>
                    </div>

                    <div className="mt-auto flex gap-2 pt-5">
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        onClick={() => navigate(`/trips/${trip.id}`)}
                      >
                        View Details
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setTripToDelete(trip)}
                        aria-label={`Delete ${getDestinationName(trip)} trip`}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmationModal
        isOpen={Boolean(tripToDelete)}
        onClose={() => setTripToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete saved trip?"
        confirmLabel="Delete trip"
        loading={deleting}
      >
        {tripToDelete && (
          <p>
            This will permanently delete the saved trip to{" "}
            <strong>{getDestinationName(tripToDelete)}</strong>.
          </p>
        )}
      </ConfirmationModal>
    </div>
  );
}
