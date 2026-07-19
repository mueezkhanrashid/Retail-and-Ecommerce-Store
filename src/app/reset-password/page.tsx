"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Lock } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) { toast.error("Passwords do not match"); return; }
    setLoading(true);
    const res = await apiPost("/api/reset-password", { token, password });
    setLoading(false);
    if (res) { toast.success("Password reset! Please sign in."); router.push("/login"); }
  }

  return (
    <GlassCard level={3} className="p-6 sm:p-8">
      {!token ? (
        <p className="text-center text-sm text-muted-foreground">Missing or invalid reset token.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <GlassInput label="New Password" type="password" icon={<Lock />} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <GlassInput label="Confirm Password" type="password" icon={<Lock />} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          <GlassButton type="submit" className="w-full" size="lg" loading={loading}>Reset Password</GlassButton>
        </form>
      )}
      <Link href="/login" className="mt-4 block text-center text-sm text-muted-foreground hover:text-foreground">Back to login</Link>
    </GlassCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="storefront relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow"><Sparkles className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight">Set New Password</h1>
        </div>
        <React.Suspense fallback={<GlassCard level={3} className="p-8 text-center text-muted-foreground">Loading…</GlassCard>}>
          <ResetForm />
        </React.Suspense>
      </div>
    </div>
  );
}
