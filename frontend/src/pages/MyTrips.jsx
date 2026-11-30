import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Search, Trash2, Users, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { deleteTrip, listTrips } from "../api/trips";
import { getErrorMessage } from "../api/errors";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Modal from "../components/ui/Modal";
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

export default function MyTrips() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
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
      return matchesSearch && matchesBudget;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "cost") {
        return Number(b.estimated_cost || 0) - Number(a.estimated_cost || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [trips, search, budgetFilter, sortBy]);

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
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-wider text-brand-600">Travel Dashboard</p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900 sm:text-4xl">My Saved Trips</h1>
        <p className="mt-2 text-sm text-slate-600">View and manage the itineraries you have saved.</p>
      </div>

      {error && (
        <ErrorState
          title="Unable to load trips"
          message={error}
          onRetry={loadTrips}
        />
      )}

      {!error && (
        <>
          <Card className="mb-6 p-4">
            <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_180px_180px]">
              <label className="relative">
                <span className="sr-only">Search by destination</span>
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search destination..."
                  className="h-10 w-full rounded-xl border border-slate-300 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>
              <select
                value={budgetFilter}
                onChange={(event) => setBudgetFilter(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm text-slate-700 outline-none focus:border-brand-500"
                aria-label="Filter by budget"
              >
                <option value="all">All budgets</option>
                <option value="within">Within budget</option>
                <option value="over">Over budget</option>
              </select>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm text-slate-700 outline-none focus:border-brand-500"
                aria-label="Sort trips"
              >
                <option value="newest">Newest first</option>
                <option value="cost">Highest estimated cost</option>
              </select>
            </div>
          </Card>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => <TripCardSkeleton key={item} />)}
            </div>
          ) : visibleTrips.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={trips.length === 0 ? "No saved trips yet" : "No trips match"}
              description={
                trips.length === 0
                  ? "Create an itinerary and save it here for quick access."
                  : "Try changing your search or budget filter."
              }
              action={
                trips.length === 0 ? (
                  <Button variant="primary" onClick={() => navigate("/planner")}>
                    Plan my first trip
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {visibleTrips.map((trip) => (
                <Card key={trip.id} hover className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{getDestinationName(trip)}</h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Saved {new Date(trip.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <Badge variant={trip.generated_by === "ai" ? "accent" : "neutral"}>
                      {trip.generated_by === "ai" ? "AI" : "Offline"}
                    </Badge>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <CalendarDays className="h-3.5 w-3.5" /> Duration
                      </p>
                      <p className="mt-1 font-bold text-slate-900">{trip.duration} days</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <Users className="h-3.5 w-3.5" /> Travelers
                      </p>
                      <p className="mt-1 font-bold text-slate-900">{trip.travelers}</p>
                    </div>
                  </div>

                  <div className="mt-3 rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="flex items-center gap-1 text-slate-500">
                        <Wallet className="h-4 w-4" /> Budget
                      </span>
                      <span className="font-semibold text-slate-900">{formatINR(trip.budget)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                      <span className="text-slate-500">Estimated (approx.)</span>
                      <span className="font-bold text-slate-900">{formatINR(trip.estimated_cost)}</span>
                    </div>
                    <Badge
                      variant={trip.is_within_budget ? "brand" : "warning"}
                      className="mt-3"
                    >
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
                      View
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
              ))}
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={Boolean(tripToDelete)}
        onClose={() => setTripToDelete(null)}
        title="Delete saved trip?"
        footer={
          <>
            <Button variant="outline" onClick={() => setTripToDelete(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>
              Delete trip
            </Button>
          </>
        }
      >
        {tripToDelete && (
          <p>
            This will permanently delete the saved trip to{" "}
            <strong>{getDestinationName(tripToDelete)}</strong>.
          </p>
        )}
      </Modal>
    </div>
  );
}
