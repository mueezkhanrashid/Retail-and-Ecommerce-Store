"use client";

import * as React from "react";
import { Sparkles, Send, Bot, User } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { apiPost } from "@/hooks/use-api";

interface Msg { role: "user" | "assistant"; content: string; }

const SUGGESTIONS = [
  "Which products should be restocked?",
  "Summarize this month's performance.",
  "Show products with low sales.",
  "Give me revenue analysis.",
];

export default function AIPage() {
  const [messages, setMessages] = React.useState<Msg[]>([
    { role: "assistant", content: "👋 Hi! I'm your OmniRetail AI Business Assistant. Ask me about sales, inventory, restocking, or this month's performance." },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, loading]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setLoading(true);
    const res = await apiPost<{ content: string; model: string }>("/api/ai/chat", { messages: next.map((m) => ({ role: m.role, content: m.content })) });
    setLoading(false);
    if (res) setMessages([...next, { role: "assistant", content: res.content }]);
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Sparkles />} title="AI Business Assistant" description="Natural-language insights powered by OpenRouter (free models)" />
      <GlassCard level={3} className="flex h-[calc(100vh-14rem)] flex-col">
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${m.role === "user" ? "bg-secondary/20 text-secondary" : "bg-primary/20 text-primary"}`}>
                {m.role === "user" ? <User className="size-5" /> : <Bot className="size-5" />}
              </span>
              <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === "user" ? "bg-secondary/15" : "glass-2"}`}>{m.content}</div>
            </div>
          ))}
          {loading && (
            <div className="flex gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-primary/20 text-primary"><Bot className="size-5" /></span>
              <div className="glass-2 flex items-center gap-1 rounded-2xl px-4 py-3">
                <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                <span className="size-2 animate-bounce rounded-full bg-primary" />
              </div>
            </div>
          )}
        </div>

        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 px-5 pb-3">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} className="glass-1 rounded-full px-3 py-1.5 text-xs hover:border-primary/40">{s}</button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-white/10 p-4">
          <input
            value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Ask anything about your business…"
            className="glass-input-surface h-11 flex-1 rounded-xl px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
          <GlassButton size="icon" onClick={() => send()} disabled={loading}><Send className="size-4" /></GlassButton>
        </div>
      </GlassCard>
    </div>
  );
}
