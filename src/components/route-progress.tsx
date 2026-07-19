"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * ============================================================
 *  GLOBAL ROUTE / ACTION PROGRESS BAR  (Amazon/YouTube-style)
 * ------------------------------------------------------------
 *  Problem it solves: after clicking something that navigates or runs a slow
 *  server operation, the app could look "stuck" — the button's spinner had
 *  already stopped but the new page/data hadn't arrived, so the user got no
 *  feedback for several seconds.
 *
 *  This renders a thin gradient bar pinned to the very top of the viewport that:
 *   - auto-starts on every App-Router navigation and finishes when the new
 *     route commits (via pathname/searchParams change), and
 *   - can be driven manually for any async op through `startProgress()` /
 *     `doneProgress()` (see `nprogress` export below), used by the API helpers
 *     and by patched `<a>`/router pushes.
 *
 *  Pure CSS + inline styles (no external deps) so it works in the sandboxed
 *  preview too.
 * ============================================================
 */

type Listener = (v: { active: boolean; value: number }) => void;

class ProgressController {
  private value = 0;
  private active = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<Listener>();
  private pending = 0;

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn({ active: this.active, value: this.value });
    return () => { this.listeners.delete(fn); };
  }

  private emit() {
    for (const fn of this.listeners) fn({ active: this.active, value: this.value });
  }

  start() {
    this.pending += 1;
    if (this.active) return;
    if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null; }
    this.active = true;
    this.value = 8;
    this.emit();
    // Creep towards ~90% while we wait, easing as it approaches.
    this.timer = setInterval(() => {
      const remaining = 90 - this.value;
      this.value += Math.max(0.4, remaining * 0.06);
      if (this.value >= 90) this.value = 90;
      this.emit();
    }, 200);
  }

  done(force = false) {
    if (!force) this.pending = Math.max(0, this.pending - 1);
    else this.pending = 0;
    if (this.pending > 0) return; // other operations still in flight
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.value = 100;
    this.emit();
    this.hideTimer = setTimeout(() => {
      this.active = false;
      this.value = 0;
      this.emit();
    }, 320);
  }
}

const controller = new ProgressController();

/** Manual controls for any async operation (fetch, form submit, etc.). */
export const nprogress = {
  start: () => controller.start(),
  done: () => controller.done(),
  /** Wrap a promise so the bar shows for its whole lifetime. */
  async track<T>(p: Promise<T>): Promise<T> {
    controller.start();
    try { return await p; } finally { controller.done(); }
  },
};

export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = React.useState({ active: false, value: 0 });
  const first = React.useRef(true);

  React.useEffect(() => controller.subscribe(setState), []);

  // Finish the bar whenever the committed route (path or query) changes.
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    controller.done(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  // Kick the bar off as soon as the user clicks an internal link or a button
  // that will navigate — gives instant feedback before the route commits.
  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = (e.target as HTMLElement)?.closest("a");
      if (!el) return;
      const href = el.getAttribute("href");
      const target = el.getAttribute("target");
      if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:") || target === "_blank") return;
      // Same-URL clicks won't change the route → don't start.
      try {
        const url = new URL(href, window.location.href);
        if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      } catch { /* ignore */ }
      controller.start();
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true } as any);
  }, []);

  if (!state.active && state.value === 0) return null;

  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        zIndex: 9999,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          height: "100%",
          width: `${state.value}%`,
          background: "linear-gradient(90deg, hsl(160 84% 39%), hsl(173 80% 45%), hsl(188 86% 53%))",
          boxShadow: "0 0 10px hsl(160 84% 45% / 0.7), 0 0 4px hsl(160 84% 45% / 0.5)",
          borderRadius: "0 2px 2px 0",
          transition: "width 200ms ease, opacity 320ms ease",
          opacity: state.value >= 100 ? 0 : 1,
        }}
      />
    </div>
  );
}
