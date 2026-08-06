"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type TopVenuesChartProps = {
  data: { venue: string; count: number }[];
};

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { value: number; payload: { venue: string } }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md text-popover-foreground">
      <p className="font-medium">{payload[0].payload.venue}</p>
      <p className="text-muted-foreground">{payload[0].value}件</p>
    </div>
  );
}

export function TopVenuesChart({ data }: TopVenuesChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        データがありません
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
        barCategoryGap="24%"
      >
        <CartesianGrid horizontal={false} stroke="var(--chart-grid)" strokeWidth={1} />
        <XAxis type="number" allowDecimals={false} hide />
        <YAxis
          type="category"
          dataKey="venue"
          tickLine={false}
          axisLine={false}
          width={140}
          tick={{ fill: "var(--chart-text-secondary)", fontSize: 12 }}
        />
        <Tooltip cursor={{ fill: "var(--chart-grid)", opacity: 0.3 }} content={<ChartTooltip />} />
        <Bar dataKey="count" fill="var(--chart-series-1)" radius={[0, 4, 4, 0]} maxBarSize={20} />
      </BarChart>
    </ResponsiveContainer>
  );
}
