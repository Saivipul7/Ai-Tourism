import { useCallback, useEffect, useState } from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { listDestinations } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DestinationCard from "../components/destinations/DestinationCard";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import SearchBar from "../components/ui/SearchBar";
import { DestinationCardSkeleton } from "../components/ui/Skeleton";

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "mountain", label: "Mountains" },
  { value: "beach", label: "Beaches" },
  { value: "history", label: "Historical Places" },
  { value: "adventure", label: "Adventure" },
  { value: "religious", label: "Religious Tourism" },
  { value: "nature", label: "Nature & Wildlife" },
  { value: "culture", label: "Culture" },
  { value: "food", label: "Food" },
  { value: "city", label: "City" },
  { value: "relaxation", label: "Relaxation" },
];

const SORT_OPTIONS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "budget_asc", label: "Budget: Low to High" },
  { value: "budget_desc", label: "Budget: High to Low" },
  { value: "newest", label: "Recently Added" },
];

export default function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get("search") || "");
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get("search") || "");
  const [category, setCategory] = useState(() => searchParams.get("category") || "");
  const [region, setRegion] = useState(() => searchParams.get("region") || "");
  const [maxBudget, setMaxBudget] = useState(() => searchParams.get("max_budget") || "");
  const [sort, setSort] = useState(() => searchParams.get("sort") || "name");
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
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const nextParams = {};
    if (debouncedSearch) nextParams.search = debouncedSearch;
    if (category) nextParams.category = category;
    if (region.trim()) nextParams.region = region.trim();
    if (maxBudget) nextParams.max_budget = maxBudget;
    if (sort && sort !== "name") nextParams.sort = sort;
    setSearchParams(nextParams, { replace: true });
  }, [debouncedSearch, category, region, maxBudget, sort, setSearchParams]);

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
          region: region.trim(),
          max_budget: maxBudget,
          sort,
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
    [debouncedSearch, category, region, maxBudget, sort]
  );

  useEffect(() => {
    fetchDestinations(1, false);
  }, [fetchDestinations]);

  const handleReset = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("");
    setRegion("");
    setMaxBudget("");
    setSort("name");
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
        <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Destination Discovery
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-charcoal sm:text-4xl">
          Explore Destinations
        </h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Browse curated destinations with approximate daily per-person budgets in INR.
        </p>
      </div>

      {/* Filters bar */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label htmlFor="explore-search" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Search destination
            </label>
            <SearchBar
              id="explore-search"
              value={searchInput}
              onChange={setSearchInput}
              placeholder="City, state, country, or keyword..."
              label="Search destination"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="explore-region" className="mb-1.5 block text-xs font-semibold text-slate-600">
              State / Country
            </label>
            <input
              id="explore-region"
              type="text"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. Rajasthan, India"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-charcoal placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="lg:col-span-2">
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-charcoal focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value || "all"} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="explore-budget" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Max daily budget (₹)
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-charcoal placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="flex gap-2 lg:col-span-2">
            <div className="flex-1">
              <label htmlFor="explore-sort" className="mb-1.5 block text-xs font-semibold text-slate-600">
                Sort by
              </label>
              <select
                id="explore-sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-sm text-charcoal focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button
                variant="outline"
                onClick={handleReset}
                title="Reset filters"
                aria-label="Reset filters"
                className="h-[42px] px-3"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Results count */}
      {!loading && !error && (
        <div className="mb-5 flex items-center justify-between text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-4 w-4 text-teal-600" aria-hidden="true" />
            Showing <strong className="text-charcoal">{destinations.length}</strong> of{" "}
            <strong className="text-charcoal">{totalCount}</strong> destinations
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
          description="Try clearing your search term, state filter, or increasing the maximum daily budget."
          action={
            <Button variant="primary" onClick={handleReset}>
              Reset all filters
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
            <div className="mt-10 text-center">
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
