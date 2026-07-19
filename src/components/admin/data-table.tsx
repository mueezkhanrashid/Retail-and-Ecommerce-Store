"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassButton } from "@/components/glass/glass-button";
import { Skeleton, EmptyState } from "@/components/ui/primitives";
import { Inbox, Search, ChevronLeft, ChevronRight } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
}

export function DataTable<T extends { id?: string }>({
  columns,
  data,
  loading,
  searchable,
  searchPlaceholder = "Search…",
  onSearch,
  emptyTitle = "No records",
  rowAction,
  pageSize = 12,
  selectable = false,
  selectedIds,
  onSelectionChange,
  bulkBar,
}: {
  columns: Column<T>[];
  data: T[] | undefined;
  loading?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  onSearch?: (q: string) => void;
  emptyTitle?: string;
  rowAction?: (row: T) => void;
  pageSize?: number;
  /** Enable a leading checkbox column for multi-select + bulk actions. */
  selectable?: boolean;
  /** Controlled set of selected row ids (requires selectable). */
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /** Render prop for the bulk-action toolbar shown when rows are selected. */
  bulkBar?: (selected: Set<string>, clear: () => void) => React.ReactNode;
}) {
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(0);
  const [internalSel, setInternalSel] = React.useState<Set<string>>(new Set());
  const sel = selectedIds ?? internalSel;
  const setSel = (next: Set<string>) => { onSelectionChange ? onSelectionChange(next) : setInternalSel(next); };

  const total = data?.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  React.useEffect(() => { if (page >= pageCount) setPage(0); }, [pageCount, page]);
  const paged = data ? data.slice(page * pageSize, page * pageSize + pageSize) : [];

  const pageIds = paged.map((r) => r.id).filter(Boolean) as string[];
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => sel.has(id));
  const toggleRow = (id: string) => { const n = new Set(sel); n.has(id) ? n.delete(id) : n.add(id); setSel(n); };
  const togglePage = () => {
    const n = new Set(sel);
    if (allPageSelected) pageIds.forEach((id) => n.delete(id));
    else pageIds.forEach((id) => n.add(id));
    setSel(n);
  };
  const clearSel = () => setSel(new Set());

  const colSpan = columns.length + (selectable ? 1 : 0);

  return (
    <GlassCard className="overflow-hidden">
      {selectable && sel.size > 0 && bulkBar && (
        <div className="flex flex-wrap items-center gap-3 border-b border-primary/20 bg-primary/[0.06] px-4 py-2.5 text-sm animate-fade-in">
          <span className="font-medium">{sel.size} selected</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">{bulkBar(sel, clearSel)}</div>
        </div>
      )}
      {searchable && (
        <div className="border-b border-white/10 p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(0); onSearch?.(e.target.value); }}
              placeholder={searchPlaceholder}
              className="glass-input-surface h-10 w-full rounded-xl pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-white/10 bg-[hsl(var(--card))]/90 text-left text-xs uppercase tracking-wider text-muted-foreground backdrop-blur">
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input type="checkbox" aria-label="Select all on page" checked={allPageSelected} onChange={togglePage}
                    className="size-4 cursor-pointer accent-[hsl(var(--primary))]" />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={cn("whitespace-nowrap px-4 py-3 font-semibold", c.align === "right" && "text-right", c.align === "center" && "text-center", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-b border-white/5" style={{ opacity: 1 - i * 0.07 }}>
                  {selectable && <td className="px-4 py-3.5"><Skeleton className="size-4" /></td>}
                  {columns.map((c, ci) => (
                    <td key={c.key} className="px-4 py-3.5">
                      <Skeleton className={cn("h-5", ci === 0 ? "w-3/4" : ci === columns.length - 1 ? "ml-auto w-16" : "w-2/3")} />
                    </td>
                  ))}
                </tr>
              ))
            ) : !data || data.length === 0 ? (
              <tr>
                <td colSpan={colSpan}>
                  <EmptyState icon={<Inbox />} title={emptyTitle} />
                </td>
              </tr>
            ) : (
              paged.map((row, ri) => {
                const rid = row.id ?? "";
                const isSel = selectable && rid ? sel.has(rid) : false;
                return (
                <tr
                  key={row.id ?? ri}
                  onClick={() => rowAction?.(row)}
                  className={cn(
                    "group/row border-b border-white/5 transition-colors hover:bg-primary/[0.07]",
                    isSel && "bg-primary/[0.08]",
                    !selectable && "[&>td:first-child]:relative [&>td:first-child]:before:absolute [&>td:first-child]:before:inset-y-0 [&>td:first-child]:before:left-0 [&>td:first-child]:before:w-0.5 [&>td:first-child]:before:bg-primary [&>td:first-child]:before:opacity-0 group-hover/row:[&>td:first-child]:before:opacity-100 [&>td:first-child]:before:transition-opacity",
                    rowAction && "cursor-pointer"
                  )}
                >
                  {selectable && (
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" aria-label="Select row" checked={isSel} onChange={() => rid && toggleRow(rid)}
                        className="size-4 cursor-pointer accent-[hsl(var(--primary))]" />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={cn("whitespace-nowrap px-4 py-3", c.align === "right" && "text-right", c.align === "center" && "text-center", c.className)}>
                      {c.render ? c.render(row) : (row as any)[c.key]}
                    </td>
                  ))}
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && total > pageSize && (
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            {page * pageSize + 1}–{Math.min((page + 1) * pageSize, total)} of {total}
          </span>
          <div className="flex items-center gap-2">
            <GlassButton variant="ghost" size="sm" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}>
              <ChevronLeft className="size-4" /> Prev
            </GlassButton>
            <span className="text-muted-foreground">Page {page + 1} / {pageCount}</span>
            <GlassButton variant="ghost" size="sm" onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page >= pageCount - 1}>
              Next <ChevronRight className="size-4" />
            </GlassButton>
          </div>
        </div>
      )}
    </GlassCard>
  );
}
