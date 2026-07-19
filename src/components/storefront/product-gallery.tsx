"use client";

import * as React from "react";
import { Package, ZoomIn, X, ChevronLeft, ChevronRight } from "lucide-react";
import { SmartImage } from "@/components/ui/smart-image";
import { cn } from "@/lib/utils";

interface Img { id: string; url: string }

/**
 * Minimal product gallery: a square main image on a soft panel with hover-zoom
 * (desktop) and a full-screen lightbox, plus a thumbnail rail. Sized sensibly so
 * it doesn't overwhelm the buy column.
 */
export function ProductGallery({ images, name }: { images: Img[]; name: string }) {
  const [active, setActive] = React.useState(0);
  const [zoom, setZoom] = React.useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = React.useState(false);
  const imgRef = React.useRef<HTMLDivElement>(null);
  const current = images[active]?.url;

  function onMove(e: React.MouseEvent) {
    const el = imgRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    setZoom({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  }
  function prev() { setActive((a) => (a - 1 + images.length) % images.length); }
  function next() { setActive((a) => (a + 1) % images.length); }

  React.useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length]);

  return (
    <div className="flex flex-col-reverse gap-4 sm:flex-row sm:gap-5">
      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex gap-3 sm:flex-col">
          {images.map((img, i) => (
            <button key={img.id} onClick={() => setActive(i)}
              className={cn("size-16 overflow-hidden rounded-[var(--radius)] border transition st-panel", active === i ? "border-[var(--ink)]" : "border-[var(--line)] opacity-70 hover:opacity-100")}
              aria-label={`View image ${i + 1}`}>
              <img src={img.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Main image */}
      <div className="group relative aspect-square flex-1 overflow-hidden rounded-[var(--radius)] border border-[var(--line)] st-panel">
        {current ? (
          <div ref={imgRef} className="relative size-full cursor-zoom-in" onMouseMove={onMove} onMouseLeave={() => setZoom(null)} onClick={() => setLightbox(true)}>
            <SmartImage src={current} alt={name} priority sizes="(max-width:1024px) 100vw, 520px" fit="cover"
              className="transition-transform duration-150"
              style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
            <span className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] st-muted opacity-0 transition-opacity group-hover:opacity-100">
              <ZoomIn className="size-3.5" /> Hover to zoom
            </span>
          </div>
        ) : (
          <div className="grid size-full place-items-center"><Package className="size-14 st-faint" /></div>
        )}
      </div>

      {/* Lightbox */}
      {lightbox && current && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(false)} role="dialog" aria-modal="true">
          <button onClick={() => setLightbox(false)} aria-label="Close" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><X className="size-5" /></button>
          {images.length > 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); prev(); }} aria-label="Previous" className="absolute left-4 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronLeft className="size-6" /></button>
              <button onClick={(e) => { e.stopPropagation(); next(); }} aria-label="Next" className="absolute right-4 grid size-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><ChevronRight className="size-6" /></button>
            </>
          )}
          <img src={current} alt={name} className="max-h-[86vh] max-w-[90vw] rounded-[var(--radius)] bg-white object-contain" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
