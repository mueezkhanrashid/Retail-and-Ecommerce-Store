"use client";

import * as React from "react";
import { Share2, Link2, Check } from "lucide-react";
import { toast } from "sonner";

/**
 * Product share buttons — WhatsApp (huge in PK), Facebook, and copy-link.
 * Uses the native Web Share API on mobile when available.
 */
export function ShareButtons({ title }: { title: string }) {
  const [copied, setCopied] = React.useState(false);

  function url() { return typeof window !== "undefined" ? window.location.href : ""; }

  async function nativeShare() {
    if (navigator.share) {
      try { await navigator.share({ title, url: url() }); } catch { /* cancelled */ }
    } else {
      copyLink();
    }
  }

  function copyLink() {
    navigator.clipboard?.writeText(url()).then(() => {
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 1600);
    }).catch(() => toast.error("Could not copy link"));
  }

  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} — ${url()}`)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`;

  return (
    <div className="mt-6 flex items-center gap-2">
      <span className="mr-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Share2 className="size-4" /> Share:</span>
      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp"
        className="press grid size-9 place-items-center rounded-full glass-2 transition hover:scale-110 hover:text-[#25D366]">
        <svg viewBox="0 0 24 24" className="size-4 fill-current"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.885-9.886 9.885M20.52 3.449C18.24 1.245 15.24 0 12.045 0 5.463 0 .104 5.334.101 11.892c0 2.096.549 4.142 1.595 5.945L0 24l6.335-1.652a12.062 12.062 0 005.71 1.447h.005c6.585 0 11.946-5.335 11.949-11.893a11.821 11.821 0 00-3.48-8.413"/></svg>
      </a>
      <a href={fb} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook"
        className="press grid size-9 place-items-center rounded-full glass-2 transition hover:scale-110 hover:text-[#1877F2]">
        <svg viewBox="0 0 24 24" className="size-4 fill-current"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073"/></svg>
      </a>
      <button onClick={copyLink} aria-label="Copy link"
        className="press grid size-9 place-items-center rounded-full glass-2 transition hover:scale-110 hover:text-primary">
        {copied ? <Check className="size-4 text-success" /> : <Link2 className="size-4" />}
      </button>
    </div>
  );
}
