"use client";

import * as React from "react";
import useSWR from "swr";
import { Search, Download, X, Filter } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassCard } from "@/components/glass/glass-card";
import { GlassInput, GlassSelect } from "@/components/glass/glass-input";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";
import { exportCSV } from "@/lib/export";

const actionColor: Record<string, any> = {
  LOGIN: "success", LOGOUT: "muted", PASSWORD_CHANGE: "warning", PASSWORD_RESET: "warning",
  "2FA_ENABLED": "success", "2FA_DISABLED": "destructive",
  PRODUCT_CREATE: "default", PRODUCT_UPDATE: "default", PRODUCT_DELETE: "destructive",
  ORDER_CREATE: "default", ORDER_UPDATE: "default", ORDER_CANCEL: "destructive",
  SALE: "success", INVENTORY_CHANGE: "warning", AGENT_EXECUTE: "secondary",
};

export default function AuditPage() {
  const [action, setAction] = React.useState("");
  const [entity, setEntity] = React.useState("");
  const [q, setQ] = React.useState("");
  const [dq, setDq] = React.useState(""); // debounced search
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  React.useEffect(() => { setPage(1); }, [action, entity, from, to]);

  const params = new URLSearchParams({ action, entity, q: dq, from, to, page: String(page), pageSize: "25" });
  const { data, isLoading } = useSWR(`/api/audit?${params.toString()}`, { keepPreviousData: true });
  const logs = data?.data?.logs ?? [];
  const total = data?.data?.total ?? 0;
  const pages = data?.data?.pages ?? 1;
  const actions: string[] = data?.data?.actions ?? [];
  const hasFilters = action || entity || dq || from || to;

  function clearFilters() { setAction(""); setEntity(""); setQ(""); setDq(""); setFrom(""); setTo(""); setPage(1); }

  async function exportAll() {
    // Fetch a larger page of the current filter for export.
    const p = new URLSearchParams({ action, entity, q: dq, from, to, page: "1", pageSize: "100" });
    const res = await fetch(`/api/audit?${p.toString()}`).then((r) => r.json());
    const rows = (res.data?.logs ?? []).map((l: any) => ({
      Timestamp: formatDate(l.createdAt, { dateStyle: "medium", timeStyle: "short" }),
      Action: l.action, User: l.user?.name ?? "System", Entity: l.entity ?? "", EntityId: l.entityId ?? "", Detail: l.detail ?? "", IP: l.ip ?? "",
    }));
    if (!rows.length) return;
    exportCSV(rows, "audit-logs");
  }

  const columns: Column<any>[] = [
    { key: "action", header: "Action", render: (l) => <Badge variant={actionColor[l.action] ?? "outline"}>{l.action}</Badge> },
    { key: "user", header: "User", render: (l) => l.user?.name ?? "System" },
    { key: "entity", header: "Entity", render: (l) => l.entity ?? "—" },
    { key: "detail", header: "Detail", render: (l) => <span className="line-clamp-1 max-w-[280px]" title={l.detail ?? ""}>{l.detail ?? "—"}</span> },
    { key: "createdAt", header: "Timestamp", render: (l) => formatDate(l.createdAt, { dateStyle: "medium", timeStyle: "short" }) },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        icon={<Search />}
        title="Audit Logs"
        description="Login activity, product, inventory & sales changes"
        action={<GlassButton variant="secondary" size="sm" onClick={exportAll} disabled={!logs.length}><Download className="size-4" /> Export CSV</GlassButton>}
      />

      {/* Filters */}
      <GlassCard className="mb-4 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground"><Filter className="size-4" /> Filters</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <GlassSelect value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action">
            <option value="">All actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </GlassSelect>
          <GlassInput placeholder="Entity (e.g. Product)" value={entity} onChange={(e) => setEntity(e.target.value)} />
          <GlassInput icon={<Search />} placeholder="Search user / detail / id" value={q} onChange={(e) => setQ(e.target.value)} />
          <GlassInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <GlassInput type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        </div>
        {hasFilters && (
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{total} matching {total === 1 ? "entry" : "entries"}</span>
            <button onClick={clearFilters} className="inline-flex items-center gap-1 text-primary hover:underline"><X className="size-3.5" /> Clear filters</button>
          </div>
        )}
      </GlassCard>

      <DataTable columns={columns} data={logs} loading={isLoading} emptyTitle="No matching audit logs" />

      {/* Pagination */}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Page {page} of {pages} · {total} entries</span>
          <div className="flex gap-2">
            <GlassButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</GlassButton>
            <GlassButton size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</GlassButton>
          </div>
        </div>
      )}
    </div>
  );
}
