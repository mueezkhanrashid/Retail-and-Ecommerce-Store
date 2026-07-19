import Link from "next/link";
import { Sparkles, Home, Compass } from "lucide-react";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";

export default function NotFound() {
  return (
    <div className="app-bg relative grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="blob left-[-10%] top-[-10%] size-[460px] bg-primary/30 animate-blob-float" />
      <GlassCard level={3} className="relative z-10 max-w-md p-10 text-center">
        <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow">
          <Sparkles className="size-7" />
        </span>
        <p className="text-6xl font-bold tracking-tight text-primary">404</p>
        <h1 className="mt-2 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">The page you're looking for doesn't exist or was moved.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/"><GlassButton><Home className="size-4" /> Home</GlassButton></Link>
          <Link href="/shop"><GlassButton variant="secondary"><Compass className="size-4" /> Shop</GlassButton></Link>
        </div>
      </GlassCard>
    </div>
  );
}
