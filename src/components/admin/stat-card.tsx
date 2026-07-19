import { GlassCard } from "@/components/glass/glass-card";
import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function StatCard({
  label,
  value,
  icon,
  trend,
  accent = "primary",
  hint,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  trend?: number;
  accent?: "primary" | "secondary" | "success" | "warning" | "destructive";
  hint?: string;
}) {
  const accentMap = {
    primary: { chip: "bg-primary/15 text-primary", glow: "shadow-[0_0_18px_-6px_hsl(var(--primary)/0.7)]", bar: "from-primary to-secondary", aura: "bg-primary/20" },
    secondary: { chip: "bg-secondary/15 text-secondary", glow: "shadow-[0_0_18px_-6px_hsl(var(--secondary)/0.7)]", bar: "from-secondary to-primary", aura: "bg-secondary/20" },
    success: { chip: "bg-success/15 text-success", glow: "shadow-[0_0_18px_-6px_hsl(var(--success)/0.7)]", bar: "from-success to-secondary", aura: "bg-success/20" },
    warning: { chip: "bg-warning/15 text-warning", glow: "shadow-[0_0_18px_-6px_hsl(var(--warning)/0.7)]", bar: "from-warning to-primary", aura: "bg-warning/20" },
    destructive: { chip: "bg-destructive/15 text-destructive", glow: "shadow-[0_0_18px_-6px_hsl(var(--destructive)/0.7)]", bar: "from-destructive to-warning", aura: "bg-destructive/20" },
  }[accent];

  return (
    <GlassCard hover className="group relative overflow-hidden p-4 sm:p-5">
      {/* soft corner aura that brightens on hover */}
      <div className={cn("pointer-events-none absolute -right-8 -top-8 size-24 rounded-full blur-2xl opacity-40 transition-opacity duration-300 group-hover:opacity-70", accentMap.aura)} />
      {/* top gradient accent strip */}
      <div className={cn("absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r opacity-70", accentMap.bar)} />

      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
          {/* Responsive, shrink-safe value — large money figures no longer overflow narrow mobile cards. */}
          <p className="break-words text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">{value}</p>
        </div>
        <div className={cn("grid size-9 shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:scale-110 [&_svg]:size-4 sm:size-11 sm:[&_svg]:size-5", accentMap.chip, accentMap.glow)}>{icon}</div>
      </div>
      {(trend !== undefined || hint) && (
        <div className="relative mt-3 flex items-center gap-2 text-xs">
          {trend !== undefined && (
            <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold", trend >= 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
              {trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(trend).toFixed(1)}%
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      )}
    </GlassCard>
  );
}
