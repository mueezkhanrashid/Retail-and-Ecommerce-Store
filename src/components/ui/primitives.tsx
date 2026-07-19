import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/* ---------------- Badge ---------------- */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/15 text-primary",
        secondary: "border-transparent bg-secondary/15 text-secondary",
        success: "border-transparent bg-success/15 text-success",
        warning: "border-transparent bg-warning/15 text-warning",
        destructive: "border-transparent bg-destructive/15 text-destructive",
        outline: "border-white/15 text-foreground/80",
        muted: "border-transparent bg-white/10 text-muted-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  }
);
export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}
export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

/* ---------------- Skeleton ---------------- */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("shimmer rounded-md", className)} {...props} />;
}

/* ---------------- Skeleton presets (content-shaped loaders) ----------------
 * Reusable, glassy loading placeholders that mirror the real content shape so
 * pages feel instant and don't "jump" when data arrives. */

/** A single glass stat/KPI card skeleton. */
export function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-2 rounded-2xl p-5", className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-2.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-7 w-28" />
        </div>
        <Skeleton className="size-10 rounded-xl" />
      </div>
    </div>
  );
}

/** A product card skeleton (matches the storefront ProductCard shape). */
export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-2 flex flex-col overflow-hidden rounded-2xl", className)}>
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-9 w-16 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

/** A responsive grid of product-card skeletons. */
export function ProductGridSkeleton({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4", className)}>
      {Array.from({ length: count }).map((_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}

/** A table skeleton (matches DataTable shape). */
export function TableSkeleton({ rows = 8, cols = 5, className }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div className={cn("glass-2 overflow-hidden rounded-2xl", className)}>
      <div className="flex gap-4 border-b border-white/10 px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => <Skeleton key={i} className="h-4 flex-1" />)}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 border-b border-white/5 px-4 py-3.5">
          {Array.from({ length: cols }).map((_, c) => <Skeleton key={c} className="h-5 flex-1" style={{ opacity: 1 - r * 0.06 }} />)}
        </div>
      ))}
    </div>
  );
}

/** A large chart/panel skeleton. */
export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-2 rounded-2xl p-5", className)}>
      <Skeleton className="mb-4 h-5 w-40" />
      <div className="flex h-[260px] items-end gap-2">
        {Array.from({ length: 14 }).map((_, i) => (
          <Skeleton key={i} className="flex-1 rounded-t-md" style={{ height: `${30 + ((i * 37) % 60)}%` }} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- EmptyState ---------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-14 text-center scale-in", className)}>
      {icon && (
        <div className="relative grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-white/10 to-white/[0.02] text-muted-foreground ring-1 ring-white/10 [&_svg]:size-7">
          <div className="pointer-events-none absolute inset-0 rounded-2xl bg-primary/10 blur-md" />
          <span className="relative">{icon}</span>
        </div>
      )}
      <div className="space-y-1">
        <p className="font-semibold">{title}</p>
        {description && <p className="mx-auto max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- ErrorState ---------------- */
export function ErrorState({ message, retry }: { message?: string; retry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="font-medium text-destructive">Something went wrong</p>
      <p className="max-w-sm text-sm text-muted-foreground">{message || "Please try again."}</p>
      {retry && (
        <button
          onClick={retry}
          className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15"
        >
          Retry
        </button>
      )}
    </div>
  );
}
