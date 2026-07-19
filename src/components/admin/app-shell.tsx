"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandPalette } from "./command-palette";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const { status } = useSession();
  const pathname = usePathname();

  // NOTE: the /admin server layout (getServerSession) has already verified a
  // staff session before this renders, so we do NOT client-redirect here — a
  // client redirect on the brief "loading"/hydration window caused a flicker
  // and, on serverless, a bounce back to /login. We only show a loader until
  // the client session hydrates, then render the shell.
  if (status === "loading") {
    return (
      <div className="app-bg grid min-h-screen place-items-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="app-bg min-h-screen">
      <div className="blob left-[-10%] top-[-5%] size-[420px] bg-primary/30" />
      <div className="blob right-[-5%] top-1/3 size-[360px] bg-secondary/20" />
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <CommandPalette />
      <div className="lg:pl-64">
        <Topbar onMenu={() => setOpen(true)} />
        <main id="main-content" tabIndex={-1} className="relative z-10 mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8">
          {/* Keyed by route → each admin page fades/rises in on navigation for a
              smooth, app-like page transition (respects reduced-motion via CSS). */}
          <div key={pathname} className="page-transition">{children}</div>
        </main>
      </div>
    </div>
  );
}

export interface PageStat {
  label: string;
  value: React.ReactNode;
  /** Optional tone for the value chip. */
  tone?: "default" | "primary" | "success" | "warning" | "destructive";
  icon?: React.ReactNode;
}

const STAT_TONE: Record<NonNullable<PageStat["tone"]>, string> = {
  default: "text-foreground",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  destructive: "text-destructive",
};

export function PageHeader({
  title,
  description,
  eyebrow,
  action,
  icon,
  stats,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  action?: React.ReactNode;
  /** Optional leading icon rendered in an indigo tile. */
  icon?: React.ReactNode;
  /** Optional inline KPI chips shown under the header. */
  stats?: PageStat[];
}) {
  return (
    <div className="mb-7 rise-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5">
          {icon && (
            <div className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15 [&_svg]:size-[1.35rem]">
              {icon}
            </div>
          )}
          <div className="space-y-1">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 className="text-2xl font-bold tracking-tight sm:text-[1.7rem]">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>
        {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </div>

      {stats && stats.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-[hsl(var(--border))] ring-1 ring-[hsl(var(--border))] sm:grid-cols-3 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div key={i} className="flex items-center gap-3 bg-[hsl(var(--card))] px-4 py-3.5 transition-colors hover:bg-primary/[0.04]">
              {s.icon && (
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/[0.08] text-primary [&_svg]:size-[1.05rem]">
                  {s.icon}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{s.label}</p>
                <p className={cn("truncate text-lg font-bold tabular-nums leading-tight", STAT_TONE[s.tone ?? "default"])}>{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
