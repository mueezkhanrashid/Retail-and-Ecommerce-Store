"use client";

import * as React from "react";

const KEY = "omni_compare";
const MAX = 4; // compare up to 4 products side-by-side
const EVT = "compare-updated";

/**
 * Product comparison list, persisted in localStorage (event-synced across
 * components/tabs). Powers the "Compare" toggle on product cards, the floating
 * compare tray, and the /compare page.
 */
export function useCompare() {
  const [ids, setIds] = React.useState<string[]>([]);

  const read = React.useCallback((): string[] => {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
  }, []);

  React.useEffect(() => {
    setIds(read());
    const r = () => setIds(read());
    window.addEventListener(EVT, r);
    window.addEventListener("storage", r);
    return () => { window.removeEventListener(EVT, r); window.removeEventListener("storage", r); };
  }, [read]);

  const persist = React.useCallback((next: string[]) => {
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVT));
  }, []);

  const has = React.useCallback((id: string) => ids.includes(id), [ids]);

  /** Add/remove a product. Returns { ok, reason } so the UI can toast a cap message. */
  const toggle = React.useCallback((id: string): { ok: boolean; added?: boolean; reason?: string } => {
    if (typeof window === "undefined" || !id) return { ok: false };
    const cur = read();
    if (cur.includes(id)) { persist(cur.filter((x) => x !== id)); return { ok: true, added: false }; }
    if (cur.length >= MAX) return { ok: false, reason: `You can compare up to ${MAX} products.` };
    persist([...cur, id]);
    return { ok: true, added: true };
  }, [read, persist]);

  const remove = React.useCallback((id: string) => { persist(read().filter((x) => x !== id)); }, [read, persist]);
  const clear = React.useCallback(() => persist([]), [persist]);

  return { ids, count: ids.length, has, toggle, remove, clear, MAX };
}
