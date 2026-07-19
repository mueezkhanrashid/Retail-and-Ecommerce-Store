"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Save, Building, Receipt, Bot, MessageCircle, ShieldCheck, Palette, MonitorSmartphone, Coins, Wallet } from "lucide-react";
import { SUPPORTED_CURRENCY_CODES, CURRENCIES } from "@/config/currencies";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { PageHeader } from "@/components/admin/app-shell";
import { GlassCard, GlassCardHeader, GlassCardTitle, GlassCardContent } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";

export default function SettingsPage() {
  const { data } = useSWR("/api/settings");
  const { data: sessRes } = useSWR("/api/sessions");
  const { data: session } = useSession();
  const activity = sessRes?.data?.activity ?? [];
  const [form, setForm] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const { data: sessUser } = useSWR("/api/2fa/status");
  const [twoFA, setTwoFA] = React.useState(false);
  const [qr, setQr] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [pw, setPw] = React.useState({ current: "", next: "" });
  const [changingPw, setChangingPw] = React.useState(false);

  // Multi-currency management
  const { data: fxRes } = useSWR("/api/currency");
  const [rates, setRates] = React.useState<Record<string, number>>({});
  const [enabled, setEnabled] = React.useState<string[]>([]);
  const [savingFx, setSavingFx] = React.useState(false);
  React.useEffect(() => {
    if (fxRes?.data) {
      const r: Record<string, number> = {};
      fxRes.data.currencies.forEach((c: any) => { r[c.code] = c.rateFromPKR; });
      // include any not-enabled with defaults so they can be toggled on
      SUPPORTED_CURRENCY_CODES.forEach((c) => { if (!(c in r)) r[c] = CURRENCIES[c].rateFromPKR; });
      setRates(r);
      setEnabled(fxRes.data.currencies.map((c: any) => c.code));
    }
  }, [fxRes]);
  async function saveFx() {
    setSavingFx(true);
    const res = await apiPost("/api/currency", { rates, enabled });
    setSavingFx(false);
    if (res) { toast.success("Currencies updated"); mutate("/api/currency"); }
  }

  React.useEffect(() => { if (sessUser?.data) setTwoFA(sessUser.data.enabled); }, [sessUser]);

  async function start2FA() {
    const res = await apiPost<{ qrDataUrl: string }>("/api/2fa/setup", {});
    if (res) setQr(res.qrDataUrl);
  }
  async function verify2FA() {
    if (code.length !== 6) { toast.error("Enter the 6-digit code"); return; }
    setVerifying(true);
    const res = await apiPost("/api/2fa/verify", { token: code });
    setVerifying(false);
    if (res) { toast.success("2FA enabled!"); setTwoFA(true); setQr(null); setCode(""); }
  }
  async function disable2FA() {
    const res = await apiPost("/api/2fa/disable", {});
    if (res) { toast.success("2FA disabled"); setTwoFA(false); setQr(null); }
  }
  function toggle2FA() {
    if (twoFA) disable2FA();
    else start2FA();
  }

  async function changePassword() {
    if (!pw.current || pw.next.length < 6) { toast.error("Enter current password & a 6+ char new password"); return; }
    setChangingPw(true);
    const res = await apiPost("/api/change-password", pw);
    setChangingPw(false);
    if (res) { toast.success("Password changed"); setPw({ current: "", next: "" }); }
  }

  React.useEffect(() => { if (data?.data) setForm(data.data); }, [data]);
  const f = (k: string) => form[k] ?? "";
  const set = (k: string, v: string) => setForm((s) => ({ ...s, [k]: v }));

  async function save() {
    setSaving(true);
    const res = await apiPost("/api/settings", form);
    setSaving(false);
    if (res) { toast.success("Settings saved"); mutate("/api/settings"); }
  }

  return (
    <div className="animate-fade-in">
      <PageHeader icon={<Building />} title="Settings" description="Business, tax, invoice, integrations & profile" action={<GlassButton onClick={save} loading={saving}><Save className="size-4" /> Save Changes</GlassButton>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><Building className="size-4 text-primary" /><GlassCardTitle>Business Information</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-3">
            <GlassInput label="Business Name" value={f("business_name")} onChange={(e) => set("business_name", e.target.value)} />
            <GlassInput label="Email" value={f("business_email")} onChange={(e) => set("business_email", e.target.value)} />
            <GlassInput label="Phone" value={f("business_phone")} onChange={(e) => set("business_phone", e.target.value)} />
            <GlassInput label="Address" value={f("business_address")} onChange={(e) => set("business_address", e.target.value)} />
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><Receipt className="size-4 text-secondary" /><GlassCardTitle>Tax & Invoice</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <GlassInput label="Currency" value={f("currency")} onChange={(e) => set("currency", e.target.value)} />
              <GlassInput label="Tax Rate (%)" value={f("tax_rate")} onChange={(e) => set("tax_rate", e.target.value)} />
            </div>
            <GlassInput label="Tax Label" value={f("tax_label")} onChange={(e) => set("tax_label", e.target.value)} />
            <GlassInput label="Invoice Prefix" value={f("invoice_prefix")} onChange={(e) => set("invoice_prefix", e.target.value)} />
            <GlassInput label="Invoice Footer" value={f("invoice_footer")} onChange={(e) => set("invoice_footer", e.target.value)} />
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><Wallet className="size-4 text-success" /><GlassCardTitle>Payment Accounts (Easypaisa / JazzCash)</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Shown to customers at checkout when they pick Easypaisa or JazzCash. They send the payment to this account, then upload a screenshot for you to confirm.</p>
            <div className="rounded-xl border border-white/10 p-3">
              <p className="mb-2 text-sm font-semibold text-primary">Easypaisa</p>
              <div className="grid grid-cols-2 gap-3">
                <GlassInput label="Account Number" value={f("easypaisa_number")} onChange={(e) => set("easypaisa_number", e.target.value)} placeholder="03XX XXXXXXX" />
                <GlassInput label="Account Holder" value={f("easypaisa_name")} onChange={(e) => set("easypaisa_name", e.target.value)} placeholder="Name as on account" />
              </div>
            </div>
            <div className="rounded-xl border border-white/10 p-3">
              <p className="mb-2 text-sm font-semibold text-secondary">JazzCash</p>
              <div className="grid grid-cols-2 gap-3">
                <GlassInput label="Account Number" value={f("jazzcash_number")} onChange={(e) => set("jazzcash_number", e.target.value)} placeholder="03XX XXXXXXX" />
                <GlassInput label="Account Holder" value={f("jazzcash_name")} onChange={(e) => set("jazzcash_name", e.target.value)} placeholder="Name as on account" />
              </div>
            </div>
            <div className="rounded-xl border border-white/10 p-3">
              <p className="mb-2 text-sm font-semibold text-info">Bank Transfer (optional)</p>
              <div className="grid grid-cols-2 gap-3">
                <GlassInput label="Account / IBAN" value={f("bank_number")} onChange={(e) => set("bank_number", e.target.value)} placeholder="PKXX XXXX ..." />
                <GlassInput label="Account Holder" value={f("bank_name")} onChange={(e) => set("bank_name", e.target.value)} placeholder="Bank + name" />
              </div>
            </div>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><Bot className="size-4 text-primary" /><GlassCardTitle>AI (OpenRouter)</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-3">
            <GlassInput
              label="OpenRouter API Key (optional)"
              type="password"
              value={f("openrouter_api_key")}
              onChange={(e) => set("openrouter_api_key", e.target.value)}
              placeholder="Leave blank if it's already in .env"
              hint="Optional. If OPENROUTER_API_KEY is set in your .env it is used automatically — no need to paste it here. Use this field only if you can't edit .env."
            />
            <GlassInput label="AI Model (free)" value={f("ai_model")} onChange={(e) => set("ai_model", e.target.value)} hint="Use a free model id, e.g. meta-llama/llama-3.1-8b-instruct:free" />
            <p className="text-xs text-muted-foreground">Set <code className="rounded bg-white/10 px-1">OPENROUTER_API_KEY</code> in your <code className="rounded bg-white/10 px-1">.env</code> and restart the server — it's picked up automatically everywhere. The field above is only a fallback. Without a key, the assistant uses an offline rule-based fallback.</p>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><MessageCircle className="size-4 text-success" /><GlassCardTitle>WhatsApp (UltraMsg)</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-3">
            <GlassInput label="Provider" value={f("wa_provider") || "ultramsg"} onChange={(e) => set("wa_provider", e.target.value)} disabled />
            <p className="text-xs text-muted-foreground">Configure <code className="rounded bg-white/10 px-1">Ultra_Instance</code> and <code className="rounded bg-white/10 px-1">WA_Ultra_token</code> in your .env file to send live messages.</p>
            <Badge variant="outline">UltraMsg is the only supported provider</Badge>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><ShieldCheck className="size-4 text-warning" /><GlassCardTitle>Security & Profile</GlassCardTitle></GlassCardHeader>
          <GlassCardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-xl glass-1 p-3">
              <div><p className="text-sm font-medium">Two-Factor Authentication (TOTP)</p><p className="text-xs text-muted-foreground">{twoFA ? "Enabled — protected by your authenticator app" : "Add an extra layer of security"}</p></div>
              <button onClick={toggle2FA} className={`relative h-6 w-11 rounded-full transition ${twoFA ? "bg-primary" : "bg-white/20"}`}>
                <span className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${twoFA ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            </div>
            {qr && !twoFA && (
              <div className="rounded-xl glass-1 p-4 text-center">
                <p className="mb-2 text-sm text-muted-foreground">Scan with Google Authenticator / Authy, then enter the 6-digit code.</p>
                <img src={qr} alt="2FA QR" className="mx-auto size-40 rounded-lg bg-white p-2" />
                <div className="mt-3 flex gap-2">
                  <GlassInput value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" className="text-center tracking-widest" />
                  <GlassButton loading={verifying} onClick={verify2FA}>Verify</GlassButton>
                </div>
              </div>
            )}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="text-sm font-medium">Change Password</p>
              <GlassInput type="password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              <GlassInput type="password" placeholder="New password (min 6 chars)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              <GlassButton size="sm" loading={changingPw} onClick={changePassword}>Update Password</GlassButton>
            </div>
            <div className="border-t border-white/10 pt-3">
              <p className="mb-2 text-sm font-medium">Signed in as</p>
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-primary/20 font-semibold text-primary">{session?.user?.name?.[0]}</span>
                <div><p className="text-sm font-medium">{session?.user?.name}</p><p className="text-xs text-muted-foreground">{session?.user?.email} · {(session?.user as any)?.roleLabel}</p></div>
              </div>
            </div>
          </GlassCardContent>
        </GlassCard>

        <GlassCard className="lg:col-span-2">
          <GlassCardHeader className="flex-row items-center justify-between">
            <div className="flex items-center gap-2"><Coins className="size-4 text-warning" /><GlassCardTitle>Multi-Currency (base: PKR)</GlassCardTitle></div>
            <GlassButton size="sm" loading={savingFx} onClick={saveFx}>Save Rates</GlassButton>
          </GlassCardHeader>
          <GlassCardContent>
            <p className="mb-3 text-xs text-muted-foreground">Prices are stored in PKR. Enable currencies and set how many units equal 1 PKR (display rate). Customers pick their currency on the storefront.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SUPPORTED_CURRENCY_CODES.map((code) => (
                <div key={code} className="flex items-center gap-2 rounded-xl glass-1 p-2.5">
                  <input type="checkbox" checked={enabled.includes(code)} onChange={(e) => setEnabled((s) => e.target.checked ? [...new Set([...s, code])] : s.filter((c) => c !== code))} disabled={code === "PKR"} className="size-4 accent-[hsl(var(--primary))]" />
                  <span className="w-12 text-sm font-medium">{code}</span>
                  <input type="number" step="0.0001" value={rates[code] ?? ""} onChange={(e) => setRates((r) => ({ ...r, [code]: Number(e.target.value) }))} disabled={code === "PKR"} className="glass-input-surface h-8 w-full rounded-lg px-2 text-xs outline-none" />
                </div>
              ))}
            </div>
          </GlassCardContent>
        </GlassCard>

        <GlassCard>
          <GlassCardHeader className="flex-row items-center gap-2"><Palette className="size-4 text-secondary" /><GlassCardTitle>Payment Methods</GlassCardTitle></GlassCardHeader>
          <GlassCardContent>
            <div className="flex flex-wrap gap-2">
              {["CASH", "EASYPAISA", "JAZZCASH", "COD", "BANK"].map((m) => <Badge key={m} variant="default">{m}</Badge>)}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Methods available across POS and online checkout.</p>
          </GlassCardContent>
        </GlassCard>

        <GlassCard className="lg:col-span-2">
          <GlassCardHeader className="flex-row items-center gap-2"><MonitorSmartphone className="size-4 text-primary" /><GlassCardTitle>Session & Login Activity</GlassCardTitle></GlassCardHeader>
          <GlassCardContent>
            {activity.length === 0 ? <p className="text-sm text-muted-foreground">No recent activity.</p> : (
              <div className="space-y-1">
                {activity.map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg glass-1 px-3 py-2 text-sm">
                    <span className="flex items-center gap-2"><Badge variant="outline">{a.action}</Badge></span>
                    <span className="text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </GlassCardContent>
        </GlassCard>
      </div>
    </div>
  );
}
