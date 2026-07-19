"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Star, PenLine, BadgeCheck, ThumbsUp, ImagePlus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

interface Props { productId: string; reviewCount: number }

export function ProductReviews({ productId, reviewCount }: Props) {
  const { t } = useI18n();
  const key = `/api/reviews?productId=${productId}`;
  const { data } = useSWR(key);
  const reviews: any[] = data?.data ?? [];

  const [form, setForm] = React.useState<any>({ rating: 5 });
  const [images, setImages] = React.useState<string[]>([]);
  const [uploading, setUploading] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [lightbox, setLightbox] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    if (images.length + files.length > 5) { toast.error("Up to 5 photos per review."); return; }
    setUploading(true);
    for (const file of files) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/reviews/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (res.ok && json.ok) setImages((prev) => [...prev, json.data.url]);
        else toast.error(json.error || "Upload failed (are you signed in?)");
      } catch { toast.error("Upload failed"); }
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit() {
    if (!form.authorName || !form.body) { toast.error("Name and review text required"); return; }
    setSubmitting(true);
    const res = await apiPost("/api/reviews", {
      productId, rating: Number(form.rating), authorName: form.authorName,
      title: form.title, body: form.body, images,
    });
    setSubmitting(false);
    if (res) {
      toast.success(res.isVerified ? "Thanks! Verified-purchase review posted." : "Review posted!");
      setForm({ rating: 5 }); setImages([]);
      mutate(key);
    }
  }

  async function markHelpful(id: string) {
    const res = await apiPost(`/api/reviews/${id}`, {});
    if (res) mutate(key);
  }

  return (
    <div id="reviews" className="mt-12 grid gap-8 scroll-mt-24 lg:grid-cols-[1fr_360px]">
      <div>
        <h2 className="mb-4 text-xl font-bold">{t("product.reviewsTitle", "Customer Reviews")} ({reviews.length || reviewCount})</h2>
        {reviews.length === 0 ? (
          <GlassCard className="p-6 text-sm text-muted-foreground">No reviews yet — be the first to review this product!</GlassCard>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <GlassCard key={r.id} className="flex flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    {r.authorName}
                    {r.isVerified && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400" title="Verified purchase">
                        <BadgeCheck className="size-3" /> {t("product.verified", "Verified")}
                      </span>
                    )}
                  </span>
                  <span className="flex text-warning">{Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="size-3.5 fill-warning" />)}</span>
                </div>
                {r.title && <p className="mt-1 text-sm font-medium">{r.title}</p>}
                {r.body && <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>}
                {r.images?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.images.map((img: any) => (
                      <button key={img.id} onClick={() => setLightbox(img.url)} className="size-16 overflow-hidden rounded-lg ring-1 ring-white/10 transition hover:ring-primary/60">
                        <img src={img.url} alt="Review photo" className="size-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex items-center gap-3 border-t border-white/10 pt-2">
                  <button onClick={() => markHelpful(r.id)} className="press flex items-center gap-1.5 text-xs text-muted-foreground transition hover:text-foreground">
                    <ThumbsUp className="size-3.5" /> {t("product.helpful", "Helpful")} {r.helpfulCount > 0 && `(${r.helpfulCount})`}
                  </button>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>

      <GlassCard level={3} className="h-fit p-6">
        <h3 className="mb-3 flex items-center gap-2 font-semibold"><PenLine className="size-4 text-primary" /> {t("product.writeReview", "Write a Review")}</h3>
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-sm font-medium text-foreground/90">Rating</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setForm({ ...form, rating: n })} aria-label={`${n} stars`}>
                  <Star className={cn("size-6 transition", n <= form.rating ? "fill-warning text-warning" : "text-muted-foreground")} />
                </button>
              ))}
            </div>
          </div>
          <GlassInput label="Your Name" value={form.authorName ?? ""} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
          <GlassInput label="Title (optional)" value={form.title ?? ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <GlassTextarea label="Review" value={form.body ?? ""} onChange={(e) => setForm({ ...form, body: e.target.value })} />

          {/* Photo upload */}
          <div>
            <p className="mb-1 text-sm font-medium text-foreground/90">Photos (optional)</p>
            <div className="flex flex-wrap gap-2">
              {images.map((url) => (
                <div key={url} className="relative size-16 overflow-hidden rounded-lg ring-1 ring-white/10">
                  <img src={url} alt="upload" className="size-full object-cover" />
                  <button onClick={() => setImages((p) => p.filter((u) => u !== url))} className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-black/70 text-white" aria-label="Remove photo"><X className="size-3" /></button>
                </div>
              ))}
              {images.length < 5 && (
                <button onClick={() => fileRef.current?.click()} disabled={uploading} className="press grid size-16 place-items-center rounded-lg border border-dashed border-white/20 text-muted-foreground transition hover:border-primary/50 hover:text-foreground">
                  {uploading ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPickFiles} />
            <p className="mt-1 text-[11px] text-muted-foreground">Sign in to add photos & get a Verified badge.</p>
          </div>

          <GlassButton className="w-full" loading={submitting} onClick={submit}>{t("product.submitReview", "Submit Review")}</GlassButton>
        </div>
      </GlassCard>

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="Review photo" className="max-h-[85vh] max-w-full rounded-xl" />
          <button className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white" aria-label="Close"><X /></button>
        </div>
      )}
    </div>
  );
}
