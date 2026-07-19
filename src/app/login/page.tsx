"use client";

import * as React from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShoppingBag, Mail, Lock, ShieldCheck, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassInput } from "@/components/glass/glass-input";
import { nprogress } from "@/components/route-progress";

/**
 * Unified sign-in for BOTH customers and staff. Customers land on /account,
 * staff (any non-CUSTOMER role) land on the admin portal (or the requested
 * callbackUrl). A single login page — the old /staff portal was removed.
 */
export default function LoginPage() {
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") || "";
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [totp, setTotp] = React.useState("");
  const [needs2FA, setNeeds2FA] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const [redirecting, setRedirecting] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    nprogress.start();
    const res = await signIn("credentials", { email, password, totp, redirect: false });
    // Treat both an explicit error AND a non-ok result as failure.
    if (res?.error || !res?.ok) {
      setLoading(false);
      nprogress.done();
      const err = res?.error || "";
      if (err.includes("2FA")) {
        setNeeds2FA(true);
        toast.message(totp ? "Invalid 2FA code" : "Enter your 6-digit authenticator code");
      } else if (err.includes("TOO_MANY_ATTEMPTS")) {
        toast.error("Too many attempts. Please wait a minute and try again.");
      } else {
        toast.error("Invalid email or password");
      }
      return;
    }

    toast.success("Welcome back!");
    // Keep the UI in an explicit "signing you in…" state through the whole
    // redirect so the page never looks frozen while /admin server-renders.
    setRedirecting(true);
    // Decide the destination based on role. We POLL the session endpoint a few
    // times because on serverless the session cookie can take a moment to be
    // readable right after sign-in — this avoids racing the cookie. Then we do a
    // HARD navigation so the freshly-set cookie is sent to the middleware on the
    // next request (a client-side router.push can bounce /admin back to /login).
    let role: string | undefined;
    for (let i = 0; i < 5; i++) {
      try {
        const s = await fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json());
        role = s?.user?.role;
        if (role) break;
      } catch { /* retry */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    let dest: string;
    if (role && role !== "CUSTOMER") {
      // Staff → admin portal (honour a staff callbackUrl, else the dashboard).
      dest = callbackUrl && callbackUrl.startsWith("/admin") ? callbackUrl : "/admin";
    } else {
      // Customer → their account (never send a customer to an /admin callback).
      dest = callbackUrl && !callbackUrl.startsWith("/admin") ? callbackUrl : "/account";
    }
    window.location.assign(dest);
  }

  return (
    <div className="storefront relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="relative z-10 w-full max-w-md">
        <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm nm-text-body transition hover:nm-text-blue">
          <ArrowLeft className="size-4" /> Back to store
        </Link>
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="mb-3 grid size-16 place-items-center rounded-2xl bg-[var(--nm-dark)] p-2.5 text-white">
            <ShoppingBag className="size-8" />
          </span>
          <h1 className="text-3xl font-bold tracking-tight nm-text-dark">Welcome back</h1>
          <p className="text-sm nm-text-muted">Sign in to your OmniRetail account</p>
        </div>

        <GlassCard level={3} className="p-6 sm:p-8">
          <form onSubmit={onSubmit} className="space-y-4">
            <GlassInput
              label="Email" type="email" value={email} icon={<Mail />}
              onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoFocus
            />
            <GlassInput
              label="Password" type="password" value={password} icon={<Lock />}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required
            />
            {needs2FA && (
              <GlassInput
                label="Authenticator Code" type="text" value={totp} icon={<ShieldCheck />}
                onChange={(e) => setTotp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456" autoFocus className="tracking-widest"
              />
            )}
            <div className="flex items-center justify-between text-sm">
              <Link href="/forgot-password" className="text-primary hover:underline">Forgot password?</Link>
              <Link href="/register" className="text-muted-foreground hover:text-foreground">Create account</Link>
            </div>
            <GlassButton type="submit" className="w-full" size="lg" loading={loading} disabled={loading}>
              {redirecting ? "Signing you in…" : "Sign In"}
            </GlassButton>
          </form>
        </GlassCard>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          New to OmniRetail?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
