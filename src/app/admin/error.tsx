"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="grid min-h-[60vh] place-items-center p-4">
      <GlassCard level={3} className="max-w-md p-8 text-center">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-destructive/20 text-destructive">
          <AlertTriangle className="size-7" />
        </span>
        <h1 className="text-xl font-semibold">This page hit an error</h1>
        <p className="mt-2 text-sm text-muted-foreground">Something went wrong loading this module. Try again or go back to the dashboard.</p>
        <div className="mt-6 flex justify-center gap-3">
          <GlassButton onClick={reset}><RotateCcw className="size-4" /> Try again</GlassButton>
          <Link href="/admin"><GlassButton variant="secondary">Dashboard</GlassButton></Link>
        </div>
      </GlassCard>
    </div>
  );
}
