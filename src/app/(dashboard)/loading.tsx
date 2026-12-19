export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header skeleton */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-3 w-36 rounded-md bg-muted" />
          <div className="h-7 w-56 rounded-lg bg-muted" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-lg bg-muted" />
          <div className="h-9 w-32 rounded-lg bg-muted" />
        </div>
      </div>

      {/* Top bento row skeleton */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-32 rounded-2xl border border-border/60 bg-surface p-5">
          <div className="h-3.5 w-24 rounded bg-muted" />
          <div className="mt-4 h-8 w-16 rounded bg-muted" />
          <div className="mt-3 h-3 w-32 rounded bg-muted" />
        </div>
        <div className="h-32 rounded-2xl border border-border/60 bg-surface p-5">
          <div className="h-3.5 w-28 rounded bg-muted" />
          <div className="mt-4 h-8 w-20 rounded bg-muted" />
          <div className="mt-3 h-3 w-36 rounded bg-muted" />
        </div>
        <div className="h-32 rounded-2xl border border-border/60 bg-surface p-5">
          <div className="h-3.5 w-24 rounded bg-muted" />
          <div className="mt-4 h-8 w-14 rounded bg-muted" />
          <div className="mt-3 h-3 w-28 rounded bg-muted" />
        </div>
      </div>

      {/* Content cards skeleton */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 h-64 rounded-2xl border border-border/60 bg-surface p-5 space-y-4">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="space-y-3">
            <div className="h-12 w-full rounded-xl bg-muted/70" />
            <div className="h-12 w-full rounded-xl bg-muted/70" />
            <div className="h-12 w-full rounded-xl bg-muted/70" />
          </div>
        </div>
        <div className="lg:col-span-5 h-64 rounded-2xl border border-border/60 bg-surface p-5 space-y-4">
          <div className="h-4 w-36 rounded bg-muted" />
          <div className="space-y-3">
            <div className="h-14 w-full rounded-xl bg-muted/70" />
            <div className="h-14 w-full rounded-xl bg-muted/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
