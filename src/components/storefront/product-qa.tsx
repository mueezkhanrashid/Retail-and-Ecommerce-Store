"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { MessageCircleQuestion, CornerDownRight, Send, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";
import { formatDate } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

export function ProductQA({ productId }: { productId: string }) {
  const { t } = useI18n();
  const key = `/api/questions?productId=${productId}`;
  const { data } = useSWR(key);
  const questions: any[] = data?.data ?? [];

  const [q, setQ] = React.useState<any>({});
  const [asking, setAsking] = React.useState(false);
  const [answerFor, setAnswerFor] = React.useState<string | null>(null);
  const [ans, setAns] = React.useState<any>({});
  const [answering, setAnswering] = React.useState(false);

  async function ask() {
    if (!q.authorName || !q.body) { toast.error("Name and question required"); return; }
    setAsking(true);
    const res = await apiPost("/api/questions", { productId, authorName: q.authorName, body: q.body });
    setAsking(false);
    if (res) { toast.success("Question posted!"); setQ({}); mutate(key); }
  }

  async function answer(questionId: string) {
    if (!ans.authorName || !ans.body) { toast.error("Name and answer required"); return; }
    setAnswering(true);
    const res = await apiPost(`/api/questions/${questionId}/answers`, { authorName: ans.authorName, body: ans.body });
    setAnswering(false);
    if (res) { toast.success("Answer posted!"); setAns({}); setAnswerFor(null); mutate(key); }
  }

  return (
    <div id="qa" className="mt-12 scroll-mt-24">
      <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
        <MessageCircleQuestion className="size-5 text-primary" /> {t("product.qaTitle", "Questions & Answers")}
      </h2>

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {questions.length === 0 ? (
            <GlassCard className="p-6 text-sm text-muted-foreground">No questions yet — ask the community anything about this product!</GlassCard>
          ) : (
            questions.map((question) => (
              <GlassCard key={question.id} className="p-4">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary">Q</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{question.body}</p>
                    <p className="text-xs text-muted-foreground">{question.authorName} · {formatDate(question.createdAt)}</p>
                  </div>
                </div>

                {question.answers?.length > 0 && (
                  <div className="mt-3 space-y-2 border-l-2 border-white/10 pl-3">
                    {question.answers.map((a: any) => (
                      <div key={a.id} className="flex items-start gap-2">
                        <CornerDownRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        <div>
                          <p className="text-sm text-foreground/90">{a.body}</p>
                          <p className="flex items-center gap-1 text-xs text-muted-foreground">
                            {a.authorName}
                            {a.isStaff && <span className="inline-flex items-center gap-0.5 text-primary"><BadgeCheck className="size-3" /> Store</span>}
                            · {formatDate(a.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {answerFor === question.id ? (
                  <div className="mt-3 space-y-2 rounded-lg glass-1 p-3">
                    <GlassInput placeholder="Your name" value={ans.authorName ?? ""} onChange={(e) => setAns({ ...ans, authorName: e.target.value })} />
                    <GlassTextarea placeholder="Your answer" rows={2} value={ans.body ?? ""} onChange={(e) => setAns({ ...ans, body: e.target.value })} />
                    <div className="flex gap-2">
                      <GlassButton size="sm" loading={answering} onClick={() => answer(question.id)}><Send className="size-3.5" /> Post answer</GlassButton>
                      <GlassButton size="sm" variant="ghost" onClick={() => { setAnswerFor(null); setAns({}); }}>Cancel</GlassButton>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setAnswerFor(question.id)} className="press mt-2 text-xs text-primary hover:underline">Answer this question</button>
                )}
              </GlassCard>
            ))
          )}
        </div>

        <GlassCard level={3} className="h-fit p-6">
          <h3 className="mb-3 flex items-center gap-2 font-semibold"><MessageCircleQuestion className="size-4 text-primary" /> {t("product.askQuestion", "Ask a Question")}</h3>
          <div className="space-y-3">
            <GlassInput label="Your Name" value={q.authorName ?? ""} onChange={(e) => setQ({ ...q, authorName: e.target.value })} />
            <GlassTextarea label="Your Question" value={q.body ?? ""} onChange={(e) => setQ({ ...q, body: e.target.value })} />
            <GlassButton className="w-full" loading={asking} onClick={ask}><Send className="size-4" /> {t("product.postQuestion", "Post Question")}</GlassButton>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
