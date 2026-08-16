import type { TicketStatus } from "@prisma/client";

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  PURCHASED: "購入済み",
  APPLIED: "申込中",
  NOT_PURCHASED: "未購入",
  LOST: "落選",
  NOT_ATTENDED: "購入済み(不参加)",
};

export const TICKET_STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "PURCHASED", label: TICKET_STATUS_LABELS.PURCHASED },
  { value: "APPLIED", label: TICKET_STATUS_LABELS.APPLIED },
  { value: "NOT_PURCHASED", label: TICKET_STATUS_LABELS.NOT_PURCHASED },
  { value: "LOST", label: TICKET_STATUS_LABELS.LOST },
  { value: "NOT_ATTENDED", label: TICKET_STATUS_LABELS.NOT_ATTENDED },
];

export const TICKET_STATUS_BADGE_CLASS: Record<TicketStatus, string> = {
  PURCHASED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  APPLIED: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  NOT_PURCHASED: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400",
  LOST: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
  NOT_ATTENDED: "bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-500",
};

export const TICKET_STATUS_CHART_COLOR_VAR: Record<TicketStatus, string> = {
  PURCHASED: "var(--chart-series-1)",
  APPLIED: "var(--chart-series-2)",
  NOT_PURCHASED: "var(--chart-series-3)",
  LOST: "var(--chart-series-4)",
  NOT_ATTENDED: "var(--chart-series-5)",
};

export const TICKET_STATUS_ICS_EMOJI: Record<TicketStatus, string> = {
  PURCHASED: "",
  APPLIED: "⏳",
  NOT_PURCHASED: "⚪️",
  LOST: "❎️",
  NOT_ATTENDED: "🙅",
};

// The two statuses that count as "still pending" — used both by the
// dashboard KPI (app/actions/stats.ts) and the events-page filter
// (lib/event-filters.ts), which must stay in agreement.
export const PENDING_TICKET_STATUSES: TicketStatus[] = ["NOT_PURCHASED", "APPLIED"];

// Statuses where a real payment has actually happened, so an unsettled
// bulk-purchase balance is meaningful — used both by the dashboard KPI
// (app/actions/stats.ts) and the settlements page (app/settlements/page.tsx),
// which must stay in agreement (excludes LOST/NOT_PURCHASED/APPLIED).
export const SETTLEABLE_TICKET_STATUSES: TicketStatus[] = ["PURCHASED", "NOT_ATTENDED"];

export const LINK_LABEL_PRESETS = ["HP", "チケット", "物販", "タイムテーブル"] as const;

export function googleMapsUrl(venue: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;
}
