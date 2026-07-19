"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Sparkles, User, Mail, Lock, Phone, Gift, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = React.useState<any>({});
  const [loading, setLoading] = React.useState(false);

  // Pre-fill email (post-purchase prompt) and referral code (invite link ?ref=).
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const email = params.get("email");
    const ref = params.get("ref");
    if (email || ref) setForm((f: any) => ({ ...f, ...(email ? { email } : {}), ...(ref ? { referralCode: ref.toUpperCase() } : {}) }));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await apiPost("/api/register", form);
    if (res) {
      await signIn("credentials", { email: form.email, password: form.password, redirect: false });
      toast.success("Account created!");
      router.push("/account");
    }
    setLoading(false);
  }

  return (
    <div className="storefront relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to store
        </Link>
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow"><Sparkles className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight">Create Account</h1>
          <p className="text-sm text-muted-foreground">Join OmniRetail to shop & track orders</p>
        </div>
        <GlassCard level={3} className="p-6 sm:p-8">
          <form onSubmit={submit} className="space-y-4">
            <GlassInput label="Full Name" icon={<User />} value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <GlassInput label="Email" type="email" icon={<Mail />} value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            <GlassInput label="Phone" icon={<Phone />} value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <GlassInput label="Password" type="password" icon={<Lock />} value={form.password ?? ""} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <GlassInput label="Referral code (optional)" icon={<Gift />} value={form.referralCode ?? ""} onChange={(e) => setForm({ ...form, referralCode: e.target.value.toUpperCase() })} />
            {form.referralCode && <p className="-mt-2 text-xs text-emerald-400">🎁 You&apos;ll get store credit off your first order!</p>}
            <GlassButton type="submit" className="w-full" size="lg" loading={loading}>Create Account</GlassButton>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">Already have an account? <Link href="/login" className="text-primary hover:underline">Sign in</Link></p>
        </GlassCard>
      </div>
    </div>
  );
}
