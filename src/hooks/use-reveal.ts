"use client";

import * as React from "react";

/**
 * useReveal — attaches an IntersectionObserver to a ref and adds an `in` class
 * the first time the element scrolls into view, triggering a CSS reveal
 * animation. Cheap, GPU-friendly, and respects prefers-reduced-motion (the CSS
 * neutralizes the transform for those users).
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(opts?: { threshold?: number; once?: boolean }) {
  const ref = React.useRef<T>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // If IntersectionObserver is unavailable, just show it.
    if (typeof IntersectionObserver === "undefined") { el.classList.add("in"); return; }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            if (opts?.once !== false) io.unobserve(e.target);
          }
        }
      },
      { threshold: opts?.threshold ?? 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [opts?.threshold, opts?.once]);
  return ref;
}

/** Reveal wrapper component for convenience. */
export function Reveal({ children, className = "", delay }: { children: React.ReactNode; className?: string; delay?: 1 | 2 | 3 | 4 }) {
  const ref = useReveal<HTMLDivElement>();
  const d = delay ? ` reveal-${delay}` : "";
  return React.createElement("div", { ref, className: `reveal${d} ${className}` }, children);
}
