"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { MessageCircle, Send, Bot, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput, GlassTextarea } from "@/components/glass/glass-input";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";

export default function WhatsAppPage() {
  const { data } = useSWR("/api/whatsapp/templates");
  const templates = data?.data?.templates ?? [];
  const log = data?.data?.messages ?? [];
  const [to, setTo] = React.useState("");
  const [body, setBody] = React.useState("");
  const [sending, setSending] = React.useState(false);

  // AI WhatsApp sales simulator
  const [simPhone, setSimPhone] = React.useState("+923001234567");
  const [simInput, setSimInput] = React.useState("");
  const [simThread, setSimThread] = React.useState<{ role: string; content: string }[]>([]);
  const [simBusy, setSimBusy] = React.useState(false);

  async function simSend() {
    if (!simInput.trim()) return;
    const msg = simInput.trim();
    setSimThread((t) => [...t, { role: "user", content: msg }]);
    setSimInput(""); setSimBusy(true);
    const res = await apiPost<{ reply: string }>("/api/whatsapp/simulate", { from: simPhone, body: msg });
    setSimBusy(false);
    if (res) setSimThread((t) => [...t, { role: "assistant", content: res.reply }]);
  }

  async function send() {
    if (!to || !body) { toast.error("Recipient and message required"); return; }
    setSending(true);
    const res = await apiPost("/api/whatsapp/send", { to, body });
    setSending(false);
    if (res) {
      toast[res.ok ? "success" : "message"](res.ok ? "Message sent" : "Queued (configure UltraMsg in Settings)");
      setBody(""); mutate("/api/whatsapp/templates");
    }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<MessageCircle />} title="WhatsApp" description="UltraMsg messaging — order updates, invoices & campaigns" />
      <div className="grid gap-4 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <GlassCardHeader><GlassCardTitle>Send Message</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-4">
            <GlassInput label="Recipient (with country code)" value={to} onChange={(e) => setTo(e.target.value)} placeholder="+923001234567" />
            <GlassTextarea label="Message" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type your message…" />
            <div className="flex flex-wrap gap-2">
              {templates.map((t: any) => (
                <button key={t.id} onClick={() => setBody(t.body)} className="glass-1 rounded-full px-3 py-1.5 text-xs hover:border-primary/40">{t.name}</button>
              ))}
            </div>
            <GlassButton onClick={send} loading={sending}><Send className="size-4" /> Send via UltraMsg</GlassButton>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader><GlassCardTitle>Recent Messages</GlassCardTitle></GlassCardHeader>
          <GlassCardContent>
            {log.length === 0 ? <EmptyState icon={<MessageCircle />} title="No messages yet" /> : (
              <div className="space-y-2">
                {log.slice(0, 10).map((m: any) => (
                  <div key={m.id} className="glass-1 rounded-xl p-3 text-sm">
                    <div className="flex items-center justify-between"><span className="font-medium">{m.to}</span><Badge variant={m.status === "SENT" ? "success" : m.status === "FAILED" ? "destructive" : "warning"}>{m.status}</Badge></div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.body}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{formatDate(m.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </GlassCardContent>
        </GlassCard>
      </div>

      {/* AI WhatsApp Sales Agent simulator */}
      <GlassCard className="mt-4">
        <GlassCardHeader className="flex-row items-center gap-2">
          <Bot className="size-4 text-primary" />
          <GlassCardTitle>AI Sales Agent — WhatsApp Simulator</GlassCardTitle>
        </GlassCardHeader>
        <GlassCardContent>
          <p className="mb-3 text-sm text-muted-foreground">
            Test how the AI replies to customers over WhatsApp (takes orders & answers product queries).
            In production, point your UltraMsg webhook to <code className="rounded bg-white/10 px-1">/api/whatsapp/webhook</code>.
          </p>
          <div className="mb-3 flex items-center gap-2">
            <Smartphone className="size-4 text-muted-foreground" />
            <GlassInput value={simPhone} onChange={(e) => setSimPhone(e.target.value)} placeholder="Customer phone" className="max-w-xs" />
          </div>
          <div className="mb-3 max-h-72 space-y-2 overflow-y-auto rounded-xl glass-1 p-3">
            {simThread.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Send a message as a customer to start, e.g. "I need a gift for my girlfriend under 30000"</p>
            ) : simThread.map((m, i) => (
              <div key={i} className={"flex " + (m.role === "user" ? "justify-end" : "justify-start")}>
                <div className={"max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm " + (m.role === "user" ? "bg-success/20" : "glass-2")}>{m.content}</div>
              </div>
            ))}
            {simBusy && <p className="text-xs text-muted-foreground">Aria is typing…</p>}
          </div>
          <div className="flex items-center gap-2">
            <GlassInput value={simInput} onChange={(e) => setSimInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && simSend()} placeholder="Type as the customer…" />
            <GlassButton onClick={simSend} loading={simBusy}><Send className="size-4" /> Send</GlassButton>
          </div>
        </GlassCardContent>
      </GlassCard>
    </div>
  );
}
