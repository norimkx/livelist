"use client";

import type { TicketStatus } from "@prisma/client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TICKET_STATUS_CHART_COLOR_VAR, TICKET_STATUS_OPTIONS } from "@/lib/constants";
import type { MonthlyStatusCounts } from "@/app/actions/stats";

type MonthlyBarChartProps = {
  data: MonthlyStatusCounts[];
};

const STATUS_ORDER = TICKET_STATUS_OPTIONS.map((o) => o.value);
const LAST_STATUS = STATUS_ORDER[STATUS_ORDER.length - 1];

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { dataKey?: string; value?: number }[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const rows = payload.filter((p) => (p.value ?? 0) > 0);
  const total = payload.reduce((sum, p) => sum + (p.value ?? 0), 0);
  if (rows.length === 0) {
    return (
      <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md text-popover-foreground">
        <p className="font-medium">{label}</p>
        <p className="text-muted-foreground">0件</p>
      </div>
    );
  }
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md text-popover-foreground">
      <p className="font-medium">{label}</p>
      <div className="mt-1 space-y-0.5">
        {rows.map((p) => {
          const status = p.dataKey as TicketStatus;
          const option = TICKET_STATUS_OPTIONS.find((o) => o.value === status);
          return (
            <p key={status} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-sm"
                style={{ backgroundColor: TICKET_STATUS_CHART_COLOR_VAR[status] }}
              />
              <span className="text-muted-foreground">{option?.label ?? status}</span>
              <span className="font-medium text-popover-foreground">{p.value}件</span>
            </p>
          );
        })}
      </div>
      <p className="mt-1 border-t pt-1 font-medium">合計 {total}件</p>
    </div>
  );
}

export function MonthlyBarChart({ data }: MonthlyBarChartProps) {
  return (
    <div className="space-y-2">
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeWidth={1} />
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            interval={0}
            tick={{ fill: "var(--chart-text-secondary)", fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-text-secondary)", fontSize: 12 }}
            width={28}
          />
          <Tooltip cursor={{ fill: "var(--chart-grid)", opacity: 0.3 }} content={<ChartTooltip />} />
          {STATUS_ORDER.map((status) => (
            <Bar
              key={status}
              dataKey={status}
              stackId="status"
              fill={TICKET_STATUS_CHART_COLOR_VAR[status]}
              radius={status === LAST_STATUS ? [4, 4, 0, 0] : 0}
              maxBarSize={24}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
        {TICKET_STATUS_OPTIONS.map(({ value, label }) => (
          <span key={value} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: TICKET_STATUS_CHART_COLOR_VAR[value] }}
            />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
