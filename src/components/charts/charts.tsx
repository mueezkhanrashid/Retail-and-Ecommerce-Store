"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend,
} from "recharts";

const COLORS = ["#4F46E5", "#0EA5E9", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#14B8A6", "#64748B"];

const axisTick = { fill: "#94a3b8", fontSize: 11.5, fontWeight: 500 } as const;
const grid = "hsl(220 16% 92%)";

/** Compact axis number formatter: 1500 → "1.5k", 2_300_000 → "2.3M". */
function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1).replace(/\.0$/, "") + "B";
  if (abs >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (abs >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

/** Polished glass tooltip shared across all charts. */
function GlassTooltip({ active, payload, label, prefix = "", suffix = "" }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-3 rounded-xl border border-white/15 px-3 py-2 text-xs shadow-glass">
      {label !== undefined && <p className="mb-1 font-semibold text-foreground">{label}</p>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2 py-0.5">
          <span className="inline-block size-2.5 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto font-semibold text-foreground tabular-nums">
            {prefix}{Number(p.value).toLocaleString()}{suffix}
          </span>
        </div>
      ))}
    </div>
  );
}

const legendStyle = { fontSize: 11.5, paddingTop: 6 };

export function SalesAreaChart({ data }: { data: { date: string; sales: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.55} />
            <stop offset="55%" stopColor="#4F46E5" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="salesStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
          <filter id="salesGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#4F46E5" floodOpacity="0.4" />
          </filter>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke={grid} vertical={false} />
        <XAxis dataKey="date" tick={axisTick} tickLine={false} axisLine={false} dy={6} />
        <YAxis tick={axisTick} tickLine={false} axisLine={false} width={52} tickFormatter={compact} />
        <Tooltip content={<GlassTooltip prefix="Rs " />} cursor={{ stroke: "#4F46E5", strokeWidth: 1, strokeDasharray: "4 4" }} />
        <Area type="monotone" dataKey="sales" name="Sales" stroke="url(#salesStroke)" strokeWidth={2.75}
          fill="url(#salesGrad)" filter="url(#salesGlow)" dot={false}
          activeDot={{ r: 5, fill: "#4F46E5", stroke: "#fff", strokeWidth: 2 }}
          animationDuration={900} animationEasing="ease-out" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CategoryPieChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <defs>
          {COLORS.map((c, i) => (
            <linearGradient key={i} id={`pie${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c} stopOpacity={1} />
              <stop offset="100%" stopColor={c} stopOpacity={0.65} />
            </linearGradient>
          ))}
        </defs>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={56} outerRadius={96}
          paddingAngle={3} cornerRadius={6} animationDuration={800} stroke="#ffffff" strokeWidth={2}>
          {data.map((_, i) => <Cell key={i} fill={`url(#pie${i % COLORS.length})`} />)}
        </Pie>
        <Tooltip content={<GlassTooltip />} />
        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={9} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function RevenueBarChart({ data }: { data: { label: string; revenue: number; expenses: number; profit: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 0 }} barGap={3} barCategoryGap="22%">
        <defs>
          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366F1" /><stop offset="100%" stopColor="#4338CA" /></linearGradient>
          <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fb7185" /><stop offset="100%" stopColor="#e11d48" /></linearGradient>
          <linearGradient id="gPro" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366F1" /><stop offset="100%" stopColor="#4338CA" /></linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} dy={6} />
        <YAxis tick={axisTick} tickLine={false} axisLine={false} width={52} tickFormatter={compact} />
        <Tooltip content={<GlassTooltip prefix="Rs " />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={9} />
        <Bar dataKey="revenue" name="Revenue" fill="url(#gRev)" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={800} />
        <Bar dataKey="expenses" name="Expenses" fill="url(#gExp)" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={900} />
        <Bar dataKey="profit" name="Profit" fill="url(#gPro)" radius={[6, 6, 0, 0]} maxBarSize={28} animationDuration={1000} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLineChart({ data, keys }: { data: any[]; keys: { key: string; color: string; label: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="4 4" stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} dy={6} />
        <YAxis tick={axisTick} tickLine={false} axisLine={false} width={52} tickFormatter={compact} />
        <Tooltip content={<GlassTooltip />} cursor={{ stroke: "#4F46E5", strokeWidth: 1, strokeDasharray: "4 4" }} />
        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={9} />
        {keys.map((k) => (
          <Line key={k.key} type="monotone" dataKey={k.key} name={k.label} stroke={k.color} strokeWidth={2.75}
            dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} animationDuration={900} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * Sales forecast: historical actuals (solid) + a linear-regression projection
 * (dashed) with a shaded confidence band for the forecast horizon.
 */
export function ForecastChart({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <ComposedChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 0 }}>
        <defs>
          <linearGradient id="gBand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#818CF8" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#818CF8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke={grid} vertical={false} />
        <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} dy={6} />
        <YAxis tick={axisTick} tickLine={false} axisLine={false} width={52} tickFormatter={compact} />
        <Tooltip content={<GlassTooltip prefix="Rs " />} cursor={{ stroke: "#4F46E5", strokeWidth: 1, strokeDasharray: "4 4" }} />
        <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={9} />
        {/* Confidence band (upper area, then transparent lower to "cut it out") */}
        <Area type="monotone" dataKey="upper" name="Upper est." stroke="none" fill="url(#gBand)" connectNulls animationDuration={800} />
        <Area type="monotone" dataKey="lower" name="Lower est." stroke="none" fill="#ffffff" fillOpacity={1} connectNulls animationDuration={800} />
        <Line type="monotone" dataKey="movingAvg" name="3-mo avg" stroke="#64748b" strokeWidth={1.5} dot={false} strokeDasharray="2 3" connectNulls animationDuration={900} />
        <Line type="monotone" dataKey="actual" name="Actual" stroke="#4F46E5" strokeWidth={2.75} dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} connectNulls animationDuration={900} />
        <Line type="monotone" dataKey="forecast" name="Forecast" stroke="#818CF8" strokeWidth={2.75} strokeDasharray="6 4" dot={{ r: 3, fill: "#818CF8" }} connectNulls animationDuration={900} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ProductBarChart({ data }: { data: { name: string; sold: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 22, left: 10, bottom: 0 }}>
        <defs>
          <linearGradient id="gProd" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#818CF8" /><stop offset="100%" stopColor="#3b82f6" /></linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="4 4" stroke={grid} horizontal={false} />
        <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} tickFormatter={compact} />
        <YAxis type="category" dataKey="name" width={124} tick={{ fill: "#cbd5e1", fontSize: 11 }} tickLine={false} axisLine={false} />
        <Tooltip content={<GlassTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="sold" name="Units sold" fill="url(#gProd)" radius={[0, 6, 6, 0]} maxBarSize={22} animationDuration={900} />
      </BarChart>
    </ResponsiveContainer>
  );
}
