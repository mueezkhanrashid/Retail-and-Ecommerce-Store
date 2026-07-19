"use client";

import * as React from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/**
 * SmartImage — a thin wrapper over next/image tuned for this app's most common
 * pattern: an image that fills a sized (aspect-ratio) parent with object-cover.
 *
 * Benefits over a raw <img>: automatic lazy-loading, responsive `srcset`,
 * modern formats (AVIF/WebP), and blur-up — a big Lighthouse win. Data URIs and
 * blob URLs (which next/image can't optimize) fall back to a plain <img>.
 */
export interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Sizes hint for responsive srcset. Defaults to a reasonable card size. */
  sizes?: string;
  /** Prioritize (eager, no lazy) — use for above-the-fold hero images. */
  priority?: boolean;
  /** object-fit mode. */
  fit?: "cover" | "contain";
  style?: React.CSSProperties;
}

export function SmartImage({ src, alt, className, sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw", priority, fit = "cover", style }: SmartImageProps) {
  const [errored, setErrored] = React.useState(false);

  if (!src || errored) {
    return null; // caller renders its own placeholder when there's no image
  }

  // next/image can't optimize data:/blob: URIs — use a native img for those.
  const isUnoptimizable = /^(data:|blob:)/.test(src);
  if (isUnoptimizable) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={className} style={style} loading={priority ? "eager" : "lazy"} onError={() => setErrored(true)} />;
  }

  const rest: Partial<ImageProps> = {};
  if (priority) rest.priority = true;
  else rest.loading = "lazy";

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      onError={() => setErrored(true)}
      style={style}
      className={cn(fit === "contain" ? "object-contain" : "object-cover", className)}
      {...rest}
    />
  );
}
