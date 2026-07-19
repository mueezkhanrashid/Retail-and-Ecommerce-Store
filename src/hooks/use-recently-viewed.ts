"use client";

import * as React from "react";

const KEY = "omni_recently_viewed";
const MAX = 8;

/**
 * Tracks recently-viewed product IDs in localStorage (most-recent first).
 * Powers the "Recently viewed" rail — a proven discovery/re-engagement feature.
 */
export function useRecentlyViewed() {
  const [ids, setIds] = React.useState<string[]>([]);

  React.useEffect(() => {
    try { setIds(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { setIds([]); }
    const r = () => { try { setIds(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch { setIds([]); } };
    window.addEventListener("recently-viewed-updated", r);
    return () => window.removeEventListener("recently-viewed-updated", r);
  }, []);

  const track = React.useCallback((id: string) => {
    if (typeof window === "undefined" || !id) return;
    let cur: string[] = [];
    try { cur = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { cur = []; }
    const next = [id, ...cur.filter((x) => x !== id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("recently-viewed-updated"));
  }, []);

  return { ids, track };
}
