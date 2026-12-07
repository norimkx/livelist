import type { EventStatus, TicketStatus } from "@prisma/client";

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  PURCHASED: "購入済み",
  APPLIED: "申込中",
  NOT_PURCHASED: "未購入",
  LOST: "落選",
};

export const TICKET_STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "PURCHASED", label: TICKET_STATUS_LABELS.PURCHASED },
  { value: "APPLIED", label: TICKET_STATUS_LABELS.APPLIED },
  { value: "NOT_PURCHASED", label: TICKET_STATUS_LABELS.NOT_PURCHASED },
  { value: "LOST", label: TICKET_STATUS_LABELS.LOST },
];

export const TICKET_STATUS_BADGE_CLASS: Record<TicketStatus, string> = {
  PURCHASED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
  APPLIED: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  NOT_PURCHASED: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400",
  LOST: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
};

export const TICKET_STATUS_CHART_COLOR_VAR: Record<TicketStatus, string> = {
  PURCHASED: "var(--chart-series-1)",
  APPLIED: "var(--chart-series-2)",
  NOT_PURCHASED: "var(--chart-series-3)",
  LOST: "var(--chart-series-4)",
};

// ics (external calendar) title prefix. PURCHASED gets no prefix; the others
// flag the ticket status at a glance. Superseded by EVENT_STATUS_ICS_TITLE_PREFIX
// when eventStatus is set (see lib/ics.ts) — once an event is postponed/
// cancelled/not-attended, the ticket status is no longer meaningful.
export const TICKET_STATUS_ICS_PREFIX: Record<TicketStatus, string> = {
  PURCHASED: "",
  APPLIED: "[申]",
  NOT_PURCHASED: "[未]",
  LOST: "[落]",
};

// The two statuses that count as "still pending" — used both by the
// dashboard KPI (app/actions/stats.ts) and the events-page filter
// (lib/event-filters.ts), which must stay in agreement.
export const PENDING_TICKET_STATUSES: TicketStatus[] = ["NOT_PURCHASED", "APPLIED"];

// Statuses where a real payment has actually happened, so an unsettled
// bulk-purchase balance is meaningful — used both by the dashboard KPI
// (app/actions/stats.ts) and the settlements page (app/settlements/page.tsx),
// which must stay in agreement (excludes LOST/NOT_PURCHASED/APPLIED).
export const SETTLEABLE_TICKET_STATUSES: TicketStatus[] = ["PURCHASED"];

// "開催状況" — a separate, optional axis from ticketStatus: whether the event
// itself was postponed/cancelled, or the user didn't attend a purchased ticket.
// Unset (null) means the event is happening as scheduled.
export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  POSTPONED: "延期",
  CANCELLED: "中止",
  NOT_ATTENDED: "不参加",
};

export const EVENT_STATUS_OPTIONS: { value: EventStatus; label: string }[] = [
  { value: "POSTPONED", label: EVENT_STATUS_LABELS.POSTPONED },
  { value: "CANCELLED", label: EVENT_STATUS_LABELS.CANCELLED },
  { value: "NOT_ATTENDED", label: EVENT_STATUS_LABELS.NOT_ATTENDED },
];

export const EVENT_STATUS_BADGE_CLASS: Record<EventStatus, string> = {
  POSTPONED: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400",
  NOT_ATTENDED: "bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-500",
};

// ics (external calendar) title prefix. Takes priority over
// TICKET_STATUS_ICS_PREFIX when set (see lib/ics.ts) — once an event has an
// eventStatus, the ticket status alone no longer describes it meaningfully.
export const EVENT_STATUS_ICS_TITLE_PREFIX: Record<EventStatus, string> = {
  POSTPONED: "[延]",
  CANCELLED: "[止]",
  NOT_ATTENDED: "[不]",
};

// The statuses that mean an event won't happen as originally scheduled —
// used both by the dashboard "upcoming" KPIs (app/actions/stats.ts) and the
// events-page filter (lib/event-filters.ts), which must stay in agreement.
// NOT_ATTENDED is deliberately excluded: the event still happened, the user
// just didn't go, so it still counts as a real (past or future) plan.
export const CANCELLED_EVENT_STATUSES: EventStatus[] = ["POSTPONED", "CANCELLED"];

// Chart-only color mapping (distinct from EVENT_STATUS_BADGE_CLASS, which is
// Tailwind classes for UI badges) — continues the ticket-status chart
// palette's series numbering (--chart-series-1〜4 are used by
// TICKET_STATUS_CHART_COLOR_VAR, --chart-series-5〜7 are for eventStatus).
export const EVENT_STATUS_CHART_COLOR_VAR: Record<EventStatus, string> = {
  POSTPONED: "var(--chart-series-5)",
  CANCELLED: "var(--chart-series-6)",
  NOT_ATTENDED: "var(--chart-series-7)",
};

// Combined lookup for the monthly bar chart (components/dashboard/monthly-bar-chart.tsx),
// where an event is bucketed by eventStatus when set, otherwise by ticketStatus —
// so both axes' colors/labels need to be addressable through a single key type.
export const CHART_STATUS_COLOR_VAR: Record<TicketStatus | EventStatus, string> = {
  ...TICKET_STATUS_CHART_COLOR_VAR,
  ...EVENT_STATUS_CHART_COLOR_VAR,
};

export const CHART_STATUS_LABEL: Record<TicketStatus | EventStatus, string> = {
  ...TICKET_STATUS_LABELS,
  ...EVENT_STATUS_LABELS,
};

export const LINK_LABEL_PRESETS = ["HP", "チケット", "物販", "タイムテーブル"] as const;

export function googleMapsUrl(venue: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue)}`;
}

// AI-facing API tokens (/settings → lib/api-tokens.ts). Kept here rather than
// in lib/api-tokens.ts so the client settings card can import them without
// pulling in node:crypto.
export const MAX_API_TOKENS_PER_USER = 10;
export const API_TOKEN_NAME_MAX_LENGTH = 50;

/** Operator contact (footer button, privacy policy). */
export const CONTACT_URL = "https://x.com/norimkx";
