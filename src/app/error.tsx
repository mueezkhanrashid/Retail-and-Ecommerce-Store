"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import Link from "next/link";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="app-bg grid min-h-screen place-items-center p-4">
      <GlassCard level={3} className="max-w-md p-10 text-center">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-destructive/20 text-destructive">
          <AlertTriangle className="size-7" />
        </span>
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">An unexpected error occurred. You can try again or return home.</p>
        <div className="mt-6 flex justify-center gap-3">
          <GlassButton onClick={reset}><RotateCcw className="size-4" /> Try again</GlassButton>
          <Link href="/"><GlassButton variant="secondary"><Home className="size-4" /> Home</GlassButton></Link>
        </div>
      </GlassCard>
    </div>
  );
}
