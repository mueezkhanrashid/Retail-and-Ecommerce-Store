"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/primitives";

/**
 * Lazy-loaded chart components. Recharts is ~200KB+; loading it only when a
 * chart is actually rendered keeps it out of the initial JS bundle (a big
 * Lighthouse / TBT win for the dashboard & analytics pages). SSR is disabled
 * (charts are client-only) with a skeleton fallback so layout doesn't jump.
 */
const fallback = () => <Skeleton className="h-full min-h-[260px] w-full rounded-xl" />;

export const SalesAreaChart = dynamic(() => import("./charts").then((m) => m.SalesAreaChart), { ssr: false, loading: fallback });
export const CategoryPieChart = dynamic(() => import("./charts").then((m) => m.CategoryPieChart), { ssr: false, loading: fallback });
export const RevenueBarChart = dynamic(() => import("./charts").then((m) => m.RevenueBarChart), { ssr: false, loading: fallback });
export const TrendLineChart = dynamic(() => import("./charts").then((m) => m.TrendLineChart), { ssr: false, loading: fallback });
export const ProductBarChart = dynamic(() => import("./charts").then((m) => m.ProductBarChart), { ssr: false, loading: fallback });
export const ForecastChart = dynamic(() => import("./charts").then((m) => m.ForecastChart), { ssr: false, loading: fallback });
