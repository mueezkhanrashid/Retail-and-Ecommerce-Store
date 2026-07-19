"use client";

import useSWR from "swr";
import { Share2, Users, CheckCircle2, Gift, Clock } from "lucide-react";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/primitives";
import { formatMoney, formatDate } from "@/lib/utils";

const statusVariant: Record<string, any> = { PENDING: "warning", QUALIFIED: "secondary", REWARDED: "success" };

export default function AdminReferralsPage() {
  const { data, isLoading } = useSWR("/api/referrals");
  const referrals = data?.data?.referrals ?? [];
  const stats = data?.data?.stats ?? { total: 0, pending: 0, rewarded: 0, totalCreditIssued: 0 };

  const columns: Column<any>[] = [
    { key: "referrer", header: "Referrer", render: (r) => <div><p className="font-medium">{r.referrer?.name}</p><p className="text-xs text-muted-foreground">{r.referrer?.email}</p></div> },
    { key: "referred", header: "Invited friend", render: (r) => <div><p className="font-medium">{r.referred?.name}</p><p className="text-xs text-muted-foreground">{r.referred?.email}</p></div> },
    { key: "code", header: "Code", render: (r) => <span className="font-mono text-sm">{r.code}</span> },
    { key: "status", header: "Status", render: (r) => <Badge variant={statusVariant[r.status] ?? "muted"}>{r.status}</Badge> },
    { key: "reward", header: "Credit issued", render: (r) => r.status === "REWARDED" ? <span className="tabular-nums">{formatMoney(Number(r.refereeReward) + Number(r.referrerReward))}</span> : <span className="text-muted-foreground">—</span> },
    { key: "createdAt", header: "Date", render: (r) => <span className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</span> },
  ];

  return (
    <div>
      <PageHeader
        icon={<Share2 />}
        title="Referrals"
        description="Invite-a-friend program — customers earn store credit for successful referrals."
        stats={[
          { label: "Total referrals", value: stats.total, icon: <Users /> },
          { label: "Awaiting first order", value: stats.pending, tone: stats.pending ? "warning" : "default", icon: <Clock /> },
          { label: "Rewarded", value: stats.rewarded, tone: "success", icon: <CheckCircle2 /> },
          { label: "Credit issued", value: formatMoney(stats.totalCreditIssued), tone: "primary", icon: <Gift /> },
        ]}
      />

      <DataTable columns={columns} data={referrals} loading={isLoading} emptyTitle="No referrals yet" />
    </div>
  );
}
