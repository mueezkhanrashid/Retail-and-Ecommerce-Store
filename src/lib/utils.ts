import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format money. Values stored as integer minor units (paisa/cents). */
export function formatMoney(minor: number, currency = "PKR", locale = "en-PK") {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(major);
  } catch {
    return `Rs ${major.toLocaleString()}`;
  }
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

export function formatDate(d: Date | string, opts?: Intl.DateTimeFormatOptions) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-PK", opts ?? { dateStyle: "medium" }).format(date);
}

/** Generate a short unique-ish code (for SKU / order numbers). */
export function genCode(prefix: string, n?: number) {
  const num = n ?? Math.floor(Math.random() * 100000);
  return `${prefix}-${String(num).padStart(5, "0")}`;
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / previous) * 100;
}
