import { ProductCardSkeleton, Skeleton } from "@/components/ui/primitives";

/** /shop skeleton — rendered INSIDE StoreShell (which already provides the
 *  navbar + footer + app background), so this is just the page content. */
export default function ShopLoading() {
  return (
    <div className="container relative z-10 py-8">
      <Skeleton className="mb-2 h-4 w-40" />
      <Skeleton className="mb-6 h-9 w-64" />

      {/* search + sort toolbar */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-11 w-full max-w-md rounded-xl" />
        <div className="flex gap-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-9 w-20 rounded-lg" />)}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* filter sidebar */}
        <div className="hidden space-y-3 lg:block">
          <Skeleton className="h-6 w-28" />
          {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-8 w-full rounded-lg" />)}
        </div>
        {/* grid */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      </div>
    </div>
  );
}
