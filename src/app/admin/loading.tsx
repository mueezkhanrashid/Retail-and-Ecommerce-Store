import { Skeleton, StatCardSkeleton, ChartSkeleton } from "@/components/ui/primitives";

/** Route-level skeleton for the admin area — mirrors the dashboard layout so
 *  navigation feels instant instead of showing a bare spinner. */
export default function AdminLoading() {
  return (
    <div className="animate-fade-in">
      {/* header */}
      <div className="mb-7 space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-72" />
      </div>
      {/* quick actions */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="glass-2 flex items-center gap-3 rounded-2xl p-4">
            <Skeleton className="size-11 rounded-xl" />
            <div className="flex-1 space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-3 w-14" /></div>
          </div>
        ))}
      </div>
      {/* stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
      </div>
      {/* charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
