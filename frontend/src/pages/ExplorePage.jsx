import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { listDestinations } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DestinationCard from "../components/destinations/DestinationCard";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import { DestinationCardSkeleton } from "../components/ui/Skeleton";

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "beach", label: "Beach" },
  { value: "nature", label: "Nature" },
  { value: "history", label: "History" },
  { value: "culture", label: "Culture" },
  { value: "adventure", label: "Adventure" },
  { value: "food", label: "Food" },
  { value: "city", label: "City" },
  { value: "relaxation", label: "Relaxation" },
];

export default function ExplorePage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [maxBudget, setMaxBudget] = useState("");
  const [page, setPage] = useState(1);

  const [destinations, setDestinations] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchDestinations = useCallback(
    async (targetPage = 1, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const data = await listDestinations({
          search: debouncedSearch,
          category,
          max_budget: maxBudget,
          page: targetPage,
        });
        const items = data.results || [];
        setDestinations((prev) => (append ? [...prev, ...items] : items));
        setTotalCount(data.count || 0);
        setHasNext(Boolean(data.next));
      } catch (err) {
        setError(getErrorMessage(err, "Unable to load destinations."));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [debouncedSearch, category, maxBudget]
  );

  useEffect(() => {
    fetchDestinations(1, false);
  }, [fetchDestinations]);

  const handleReset = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("");
    setMaxBudget("");
    setPage(1);
  };

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchDestinations(nextPage, true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Explore Destinations
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Browse curated India and international destinations with approximate daily per-person budgets.
        </p>
      </div>

      {/* Filters bar */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="explore-search" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Search destination
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="explore-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="City, region, country, or keyword..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="explore-category" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Category
            </label>
            <select
              id="explore-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value || "all"} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="explore-budget" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Max daily budget (INR)
            </label>
            <input
              id="explore-budget"
              type="number"
              min="0"
              step="500"
              value={maxBudget}
              onChange={(e) => {
                setMaxBudget(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. 5000"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="flex items-end md:col-span-1">
            <Button
              variant="outline"
              onClick={handleReset}
              className="w-full"
              title="Reset filters"
              aria-label="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Results count */}
      {!loading && !error && (
        <div className="mb-4 flex items-center justify-between text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-brand-600" />
            Showing <strong className="text-slate-900">{destinations.length}</strong> of{" "}
            <strong className="text-slate-900">{totalCount}</strong> destinations
          </span>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <DestinationCardSkeleton key={idx} />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchDestinations(1, false)} />
      ) : destinations.length === 0 ? (
        <EmptyState
          title="No destinations match your filters"
          description="Try clearing your search term or raising your maximum daily budget."
          action={
            <Button variant="outline" onClick={handleReset}>
              Clear all filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {destinations.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>

          {hasNext && (
            <div className="mt-10 flex justify-center">
              <Button variant="outline" size="lg" loading={loadingMore} onClick={handleLoadMore}>
                Load more destinations
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
