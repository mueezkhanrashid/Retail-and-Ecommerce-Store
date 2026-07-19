"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles, Mail, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { apiPost } from "@/hooks/use-api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await apiPost<{ message: string; resetToken?: string }>("/api/forgot-password", { email });
    setLoading(false);
    if (res) { setSent(res.resetToken ? `/reset-password?token=${res.resetToken}` : null); toast.success(res.message); }
  }

  return (
    <div className="storefront relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow"><Sparkles className="size-7" /></span>
          <h1 className="text-2xl font-bold tracking-tight">Reset Password</h1>
          <p className="text-sm text-muted-foreground">Enter your email to receive a reset link</p>
        </div>
        <GlassCard level={3} className="p-6 sm:p-8">
          {sent !== null ? (
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Reset link generated (demo mode). In production this is emailed.</p>
              {sent && <Link href={sent}><GlassButton className="mt-4 w-full">Continue to Reset</GlassButton></Link>}
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <GlassInput label="Email" type="email" icon={<Mail />} value={email} onChange={(e) => setEmail(e.target.value)} required />
              <GlassButton type="submit" className="w-full" size="lg" loading={loading}>Send Reset Link</GlassButton>
            </form>
          )}
          <Link href="/login" className="mt-4 flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back to login</Link>
        </GlassCard>
      </div>
    </div>
  );
}
