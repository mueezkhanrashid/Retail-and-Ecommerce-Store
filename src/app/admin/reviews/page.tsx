"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { useSession } from "next-auth/react";
import { Star, BadgeCheck, MessageCircleQuestion, Check, X, Trash2, Eye, EyeOff, CornerDownRight } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassSelect } from "@/components/glass/glass-input";
import { Badge, Skeleton, EmptyState } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { hasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";

const statusVariant: Record<string, any> = { PUBLISHED: "success", PENDING: "warning", REJECTED: "destructive" };

export default function ReviewsAdminPage() {
  const [tab, setTab] = React.useState<"reviews" | "questions">("reviews");
  const [statusFilter, setStatusFilter] = React.useState("");
  const key = `/api/admin/moderation${statusFilter ? `?status=${statusFilter}` : ""}`;
  const { data, isLoading } = useSWR(key);
  const reviews: any[] = data?.data?.reviews ?? [];
  const questions: any[] = data?.data?.questions ?? [];

  const { data: session } = useSession();
  const perms = (session?.user as any)?.permissions as string[] | undefined;
  const canModerate = hasPermission(perms, "reviews.moderate");

  const [busy, setBusy] = React.useState<string | null>(null);

  async function moderate(id: string, status: string) {
    setBusy(id);
    const res = await apiPost(`/api/reviews/${id}`, { status }, "PATCH");
    setBusy(null);
    if (res) { toast.success(`Review ${status.toLowerCase()}`); mutate(key); }
  }
  async function removeReview(id: string) {
    setBusy(id);
    const res = await apiPost(`/api/reviews/${id}`, {}, "DELETE");
    setBusy(null);
    if (res) { toast.success("Review deleted"); mutate(key); }
  }

  const pendingReviews = reviews.filter((r) => r.status === "PENDING").length;
  const avgRating = reviews.length ? (reviews.reduce((s, r) => s + (r.rating ?? 0), 0) / reviews.length).toFixed(1) : "—";
  const pendingQuestions = questions.filter((q) => (q.answers?.length ?? 0) === 0 && q.status !== "REJECTED").length;

  return (
    <div>
      <PageHeader
        icon={<Star />}
        title="Reviews & Q&A"
        description="Moderate customer reviews (with photos & verified-purchase badges) and product questions."
        stats={[
          { label: "Reviews", value: reviews.length, icon: <Star /> },
          { label: "Avg rating", value: avgRating, tone: "warning", icon: <Star /> },
          { label: "Pending reviews", value: pendingReviews, tone: pendingReviews ? "warning" : "success", icon: <Check /> },
          { label: "Open questions", value: pendingQuestions, tone: pendingQuestions ? "primary" : "default", icon: <MessageCircleQuestion /> },
        ]}
        action={
          <GlassSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
            <option value="">All statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
          </GlassSelect>
        }
      />

      <div className="mb-4 flex gap-2">
        <GlassButton variant={tab === "reviews" ? "primary" : "ghost"} size="sm" onClick={() => setTab("reviews")}><Star className="size-4" /> Reviews ({reviews.length})</GlassButton>
        <GlassButton variant={tab === "questions" ? "primary" : "ghost"} size="sm" onClick={() => setTab("questions")}><MessageCircleQuestion className="size-4" /> Questions ({questions.length})</GlassButton>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : tab === "reviews" ? (
        reviews.length === 0 ? (
          <GlassCard className="p-8"><EmptyState icon={<Star />} title="No reviews" description="Customer reviews will appear here for moderation." /></GlassCard>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <GlassCard key={r.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{r.authorName}</span>
                      {r.isVerified && <span className="inline-flex items-center gap-0.5 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success"><BadgeCheck className="size-3" /> Verified</span>}
                      <span className="flex text-warning">{Array.from({ length: r.rating }).map((_, i) => <Star key={i} className="size-3.5 fill-warning" />)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{r.product?.name} · {formatDate(r.createdAt)}</p>
                  </div>
                  <Badge variant={statusVariant[r.status] ?? "muted"}>{r.status}</Badge>
                </div>
                {r.title && <p className="mt-1.5 text-sm font-medium">{r.title}</p>}
                {r.body && <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>}
                {r.images?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.images.map((img: any) => <img key={img.id} src={img.url} alt="" className="size-16 rounded-lg object-cover ring-1 ring-white/10" />)}
                  </div>
                )}
                {canModerate && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-white/10 pt-3">
                    {r.status !== "PUBLISHED" && <GlassButton size="sm" variant="success" loading={busy === r.id} onClick={() => moderate(r.id, "PUBLISHED")}><Eye className="size-3.5" /> Publish</GlassButton>}
                    {r.status !== "REJECTED" && <GlassButton size="sm" variant="secondary" loading={busy === r.id} onClick={() => moderate(r.id, "REJECTED")}><EyeOff className="size-3.5" /> Reject</GlassButton>}
                    <GlassButton size="sm" variant="ghost" className="text-destructive" loading={busy === r.id} onClick={() => removeReview(r.id)}><Trash2 className="size-3.5" /> Delete</GlassButton>
                  </div>
                )}
              </GlassCard>
            ))}
          </div>
        )
      ) : (
        questions.length === 0 ? (
          <GlassCard className="p-8"><EmptyState icon={<MessageCircleQuestion />} title="No questions" description="Customer questions will appear here." /></GlassCard>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => (
              <GlassCard key={q.id} className="p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary">Q</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{q.body}</p>
                    <p className="text-xs text-muted-foreground">{q.authorName} · {q.product?.name} · {formatDate(q.createdAt)}</p>
                  </div>
                  <Badge variant={statusVariant[q.status] ?? "muted"}>{q.status}</Badge>
                </div>
                {q.answers?.length > 0 && (
                  <div className="mt-2 space-y-1 border-l-2 border-white/10 pl-3">
                    {q.answers.map((a: any) => (
                      <p key={a.id} className="flex items-start gap-1.5 text-sm text-muted-foreground"><CornerDownRight className="mt-0.5 size-3.5 shrink-0" /> {a.body} <span className="text-xs">— {a.authorName}</span></p>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-muted-foreground">{q.answers?.length ?? 0} answer(s)</p>
              </GlassCard>
            ))}
          </div>
        )
      )}
    </div>
  );
}
