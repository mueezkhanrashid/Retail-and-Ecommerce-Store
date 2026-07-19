import { Skeleton, ProductGridSkeleton } from "@/components/ui/primitives";

/** Storefront route-level skeleton — a light content-shaped placeholder so the
 *  first paint feels instant while data streams in. */
export default function Loading() {
  return (
    <div className="app-bg min-h-screen">
      {/* faux navbar */}
      <div className="sticky top-0 z-10 border-b border-white/10 glass-1">
        <div className="container flex h-16 items-center justify-between">
          <Skeleton className="h-8 w-32" />
          <div className="hidden gap-6 md:flex">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-4 w-16" />)}
          </div>
          <div className="flex gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <Skeleton className="size-9 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="container relative z-10 py-8">
        {/* hero row */}
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <Skeleton className="h-7 w-56 rounded-full" />
            <Skeleton className="h-12 w-4/5" />
            <Skeleton className="h-12 w-3/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-12 w-36 rounded-xl" />
              <Skeleton className="h-12 w-36 rounded-xl" />
            </div>
          </div>
          <Skeleton className="mx-auto aspect-[4/5] w-full max-w-sm rounded-[26px]" />
        </div>

        {/* product grid */}
        <div className="mt-14 space-y-4">
          <Skeleton className="h-6 w-48" />
          <ProductGridSkeleton count={8} />
        </div>
      </div>
    </div>
  );
}
