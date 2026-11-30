export function DestinationCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card">
      <div className="h-52 w-full animate-pulse bg-slate-200" />
      <div className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-1/2 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
        </div>
        <div className="h-4 w-1/3 animate-pulse rounded-lg bg-slate-100" />
        <div className="space-y-2 pt-1">
          <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-72 w-full animate-pulse rounded-2xl bg-slate-200 sm:h-96" />
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="h-8 w-2/3 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
        </div>
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}
