"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { Bell, BellRing, Check } from "lucide-react";
import { toast } from "sonner";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { useI18n } from "@/components/i18n-provider";

/**
 * Back-in-stock alert opt-in shown on out-of-stock product pages. Logged-in
 * customers just tap the button; guests enter an email/phone.
 */
export function BackInStock({ productId }: { productId: string }) {
  const { data: session } = useSession();
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const isAuthed = !!session?.user;

  async function subscribe(payload: { email?: string; phone?: string }) {
    setLoading(true);
    try {
      const res = await fetch("/api/stock-notify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, ...payload }),
      });
      const json = await res.json();
      if (res.ok && json.ok) { setDone(true); toast.success(t("stock.subscribed", "We'll email you when it's back!")); }
      else toast.error(json.error || "Could not subscribe");
    } catch { toast.error("Network error"); }
    setLoading(false);
  }

  if (done) {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
        <Check className="size-4" /> {t("stock.subscribed", "We'll notify you when this item is back in stock.")}
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium"><BellRing className="size-4 text-primary" /> {t("stock.notifyTitle", "Notify me when it's back in stock")}</p>
      {isAuthed ? (
        <GlassButton size="sm" loading={loading} onClick={() => subscribe({ email: session!.user!.email || undefined })}>
          <Bell className="size-4" /> {t("stock.notifyMe", "Notify me")}
        </GlassButton>
      ) : !open ? (
        <GlassButton size="sm" variant="secondary" onClick={() => setOpen(true)}><Bell className="size-4" /> {t("stock.notifyMe", "Notify me")}</GlassButton>
      ) : (
        <div className="space-y-2">
          <GlassInput type="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <GlassInput placeholder="or WhatsApp number (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <GlassButton size="sm" loading={loading} disabled={!email && !phone} onClick={() => subscribe({ email: email || undefined, phone: phone || undefined })}>
            <Bell className="size-4" /> {t("stock.notifyMe", "Notify me")}
          </GlassButton>
        </div>
      )}
    </div>
  );
}
