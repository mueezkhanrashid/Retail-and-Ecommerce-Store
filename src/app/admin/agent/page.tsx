"use client";

import * as React from "react";
import useSWR from "swr";
import { toast } from "sonner";
import {
  Bot, User, Send, Sparkles, Wrench, ShieldCheck, Check, X, Brain, Trash2, Zap, AlertTriangle,
} from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

interface Action { id: string; tool: string; summary: string; permission: string; status?: string }
interface Msg { role: "user" | "assistant"; content: string; tools?: { name: string }[]; actions?: Action[]; model?: string }

const SUGGESTIONS = [
  "What needs restocking right now?",
  "Show me the P&L and expense breakdown",
  "Add a product Wireless Mouse price 1499 stock 40 category Accessories",
  "Add customer Ali Khan phone 03001234567 city Karachi",
  "Which products are dead stock I should clear?",
  "Set the stock of iPhone 15 Pro to 60",
];

export default function AgentPage() {
  const [messages, setMessages] = React.useState<Msg[]>([
    { role: "assistant", content: "👋 I'm ARIA-OPS, your autonomous operations agent. I can analyse the business, find restock needs, look up orders, and — with your confirmation — adjust stock, update prices or post staff alerts. I also remember what you tell me. What shall we do?" },
  ]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const { data: memRes, mutate: mutateMem } = useSWR("/api/agent/memory");
  const memories = memRes?.data ?? [];
  const [memKey, setMemKey] = React.useState("");
  const [memVal, setMemVal] = React.useState("");
  const [savingMem, setSavingMem] = React.useState(false);

  async function addMemory() {
    if (!memKey.trim() || !memVal.trim()) { toast.error("Enter both a label and a value"); return; }
    setSavingMem(true);
    const res = await apiPost("/api/agent/memory", { key: memKey.trim(), value: memVal.trim(), kind: "PREFERENCE" });
    setSavingMem(false);
    if (res) { toast.success("Saved to memory"); setMemKey(""); setMemVal(""); mutateMem(); }
  }

  React.useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, loading]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content }]);
    setLoading(true);
    const res = await apiPost<any>("/api/agent", { message: content });
    setLoading(false);
    if (res) {
      setMessages((m) => [...m, {
        role: "assistant", content: res.reply,
        tools: (res.usedTools || []).map((t: any) => ({ name: t.name })),
        actions: res.proposedActions || [], model: res.model,
      }]);
      mutateMem();
    } else {
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I hit an error. Please try again." }]);
    }
  }

  async function decide(msgIdx: number, action: Action, decision: "confirm" | "reject") {
    const res = await apiPost<any>("/api/agent/execute", { actionId: action.id, decision });
    if (res) {
      toast.success(decision === "confirm" ? "Action executed ✓" : "Action dismissed");
      setMessages((m) => m.map((msg, i) => i !== msgIdx ? msg : {
        ...msg, actions: (msg.actions || []).map((a) => a.id === action.id ? { ...a, status: decision === "confirm" ? "EXECUTED" : "REJECTED" } : a),
      }));
    }
  }

  async function forget(id: string) {
    const r = await fetch(`/api/agent/memory?id=${id}`, { method: "DELETE" });
    if (r.ok) { toast.success("Forgotten"); mutateMem(); }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Bot />}
        eyebrow="Autonomous · Tool-using · Memory"
        title="AI Agent"
        description="An agent that reasons, uses secured tools, and acts with your confirmation"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Chat */}
        <GlassCard level={3} className="flex h-[70vh] flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m, i) => (
              <div key={i} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", m.role === "user" ? "bg-primary/20 text-primary" : "bg-gradient-to-br from-primary to-secondary text-primary-foreground")}>
                  {m.role === "user" ? <User className="size-4" /> : <Bot className="size-4" />}
                </span>
                <div className={cn("max-w-[85%] space-y-2", m.role === "user" && "items-end text-right")}>
                  <div className={cn("inline-block whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm", m.role === "user" ? "bg-primary text-primary-foreground" : "glass-2")}>
                    {m.content}
                  </div>
                  {/* tool-use chips */}
                  {m.tools && m.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.tools.map((t, j) => (
                        <span key={j} className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-white/10">
                          <Wrench className="size-3 text-primary" /> {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* proposed write actions -> confirmation cards */}
                  {m.actions && m.actions.length > 0 && m.actions.map((a) => (
                    <div key={a.id} className="rounded-xl border border-warning/30 bg-warning/[0.06] p-3 text-left text-sm">
                      <p className="flex items-center gap-1.5 font-medium"><AlertTriangle className="size-4 text-warning" /> Action needs your confirmation</p>
                      <p className="mt-1 text-foreground/90">{a.summary}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">requires <code className="rounded bg-white/10 px-1">{a.permission}</code></p>
                      {a.status === "EXECUTED" ? <Badge variant="success" className="mt-2">Executed ✓</Badge>
                        : a.status === "REJECTED" ? <Badge variant="muted" className="mt-2">Dismissed</Badge>
                        : (
                          <div className="mt-2 flex gap-2">
                            <GlassButton size="sm" onClick={() => decide(i, a, "confirm")}><Check className="size-3.5" /> Confirm</GlassButton>
                            <GlassButton size="sm" variant="ghost" onClick={() => decide(i, a, "reject")}><X className="size-3.5" /> Dismiss</GlassButton>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-secondary text-primary-foreground"><Bot className="size-4" /></span>
                <div className="glass-2 flex items-center gap-1.5 rounded-2xl px-4 py-3">
                  <span className="size-2 animate-bounce rounded-full bg-primary" style={{ animationDelay: "0ms" }} />
                  <span className="size-2 animate-bounce rounded-full bg-primary" style={{ animationDelay: "150ms" }} />
                  <span className="size-2 animate-bounce rounded-full bg-primary" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            )}
          </div>

          {/* suggestions + input */}
          <div className="border-t border-white/10 p-4">
            {messages.length <= 1 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="press rounded-full bg-white/5 px-3 py-1.5 text-xs text-foreground/80 ring-1 ring-white/10 transition hover:bg-white/10">
                    {s}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
              <input
                value={input} onChange={(e) => setInput(e.target.value)}
                placeholder="Ask the agent to analyse or do something…"
                className="glass-input-surface h-11 flex-1 rounded-xl px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
              <GlassButton type="submit" size="icon" loading={loading} aria-label="Send"><Send className="size-4" /></GlassButton>
            </form>
          </div>
        </GlassCard>

        {/* Side panel: capabilities + memory */}
        <div className="space-y-5">
          <GlassCard>
            <GlassCardHeader><GlassCardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-success" /> Safe by design</GlassCardTitle></GlassCardHeader>
            <GlassCardContent className="space-y-2 text-xs text-muted-foreground">
              <p className="flex items-start gap-2"><Zap className="mt-0.5 size-3.5 text-primary" /> Reads run automatically; every tool is gated by your permissions.</p>
              <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-3.5 text-warning" /> Changes (stock/price/alerts) always need your confirmation.</p>
              <p className="flex items-start gap-2"><ShieldCheck className="mt-0.5 size-3.5 text-success" /> Every executed action is audit-logged.</p>
            </GlassCardContent>
          </GlassCard>

          <GlassCard>
            <GlassCardHeader className="flex flex-row items-center justify-between">
              <GlassCardTitle className="flex items-center gap-2"><Brain className="size-4 text-primary" /> Agent memory</GlassCardTitle>
              <span className="text-xs text-muted-foreground">{memories.length}</span>
            </GlassCardHeader>
            <GlassCardContent>
              {/* Manual teach form — works even in offline mode */}
              <div className="mb-3 space-y-2 rounded-lg bg-white/[0.03] p-2.5">
                <input
                  value={memKey}
                  onChange={(e) => setMemKey(e.target.value)}
                  placeholder="Label (e.g. reorder threshold)"
                  className="glass-input-surface h-8 w-full rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-primary/30"
                />
                <div className="flex gap-2">
                  <input
                    value={memVal}
                    onChange={(e) => setMemVal(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addMemory()}
                    placeholder="Value (e.g. keep 20 units)"
                    className="glass-input-surface h-8 flex-1 rounded-lg px-2 text-xs outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <GlassButton size="sm" loading={savingMem} onClick={addMemory}>Save</GlassButton>
                </div>
              </div>
              {memories.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nothing remembered yet. Add a preference above, or just tell the agent (e.g. “always keep 20 units of best-sellers”) — it remembers across sessions.</p>
              ) : (
                <div className="space-y-2">
                  {memories.map((m: any) => (
                    <div key={m.id} className="group flex items-start justify-between gap-2 rounded-lg bg-white/[0.03] p-2.5 text-xs">
                      <div>
                        <span className="mr-1 rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">{m.kind}</span>
                        <span className="font-medium">{m.key}</span>
                        <p className="text-muted-foreground">{m.value}</p>
                      </div>
                      <button onClick={() => forget(m.id)} className="opacity-0 transition group-hover:opacity-100" aria-label="Forget"><Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" /></button>
                    </div>
                  ))}
                </div>
              )}
            </GlassCardContent>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
