import type { MonthCursor } from "@/lib/calendar-grid";
import { EVENT_STATUS_LABELS, TICKET_STATUS_LABELS } from "@/lib/constants";
import {
  ALL_VALUE,
  NONE_EVENT_STATUS,
  NOT_CANCELLED_EVENT_STATUS,
  PENDING_STATUS,
  type SortOrder,
} from "@/lib/event-filters";

/**
 * The /events page's filter/sort/view state, mirrored into its URL query (see
 * components/events/events-page-client.tsx) so returning from an event's edit
 * page — or reloading, or sharing the link — restores the same view.
 *
 * `year` / `status` / `eventStatus` / `period=upcoming` / `sort=asc` are also
 * what the dashboard's KPI links (app/page.tsx, upcoming-events-card.tsx)
 * produce, pinned by app/actions/stats.test.ts — keep their names and
 * meanings unchanged. Default values are left out of the URL entirely.
 */

export type EventViewMode = "list" | "card" | "calendar";

export const EVENT_VIEW_MODES: readonly EventViewMode[] = ["list", "card", "calendar"];

export type EventListState = {
  query: string;
  year: string;
  month: string;
  venue: string;
  ticketStatus: string;
  eventStatus: string;
  upcomingOnly: boolean;
  sort: SortOrder;
  /** null = the device default (list on desktop, card on mobile). */
  view: EventViewMode | null;
  /** Calendar view's displayed month; null = the current month. */
  calendarMonth: MonthCursor | null;
};

export const DEFAULT_EVENT_LIST_STATE: EventListState = {
  query: "",
  year: ALL_VALUE,
  month: ALL_VALUE,
  venue: ALL_VALUE,
  ticketStatus: ALL_VALUE,
  eventStatus: ALL_VALUE,
  upcomingOnly: false,
  sort: "date-desc",
  view: null,
  calendarMonth: null,
};

const TICKET_STATUS_VALUES = new Set<string>([PENDING_STATUS, ...Object.keys(TICKET_STATUS_LABELS)]);
const EVENT_STATUS_VALUES = new Set<string>([
  NONE_EVENT_STATUS,
  NOT_CANCELLED_EVENT_STATUS,
  ...Object.keys(EVENT_STATUS_LABELS),
]);

type ParamsLike = { get(name: string): string | null };

function parseCalendarMonth(value: string | null): MonthCursor | null {
  const m = value?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year: Number(m[1]), month: month - 1 };
}

function formatCalendarMonth({ year, month }: MonthCursor): string {
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}`;
}

/** Unknown or malformed values fall back to the default rather than erroring. */
export function parseEventListQuery(params: ParamsLike): EventListState {
  const year = params.get("year");
  const month = params.get("month");
  const venue = params.get("venue");
  const status = params.get("status");
  const eventStatus = params.get("eventStatus");
  const view = params.get("view");
  const monthNum = Number(month);

  return {
    query: params.get("q") ?? "",
    year: year && /^\d{4}$/.test(year) ? year : ALL_VALUE,
    month: month && /^\d{1,2}$/.test(month) && monthNum >= 1 && monthNum <= 12 ? String(monthNum) : ALL_VALUE,
    venue: venue ? venue : ALL_VALUE,
    ticketStatus: status && TICKET_STATUS_VALUES.has(status) ? status : ALL_VALUE,
    eventStatus: eventStatus && EVENT_STATUS_VALUES.has(eventStatus) ? eventStatus : ALL_VALUE,
    upcomingOnly: params.get("period") === "upcoming",
    sort: params.get("sort") === "asc" ? "date-asc" : "date-desc",
    view: (EVENT_VIEW_MODES as readonly string[]).includes(view ?? "") ? (view as EventViewMode) : null,
    calendarMonth: parseCalendarMonth(params.get("cal")),
  };
}

/** The query string (without "?") for `state`; "" when everything is default. */
export function serializeEventListQuery(state: EventListState): string {
  const params = new URLSearchParams();
  if (state.query) params.set("q", state.query);
  if (state.year !== ALL_VALUE) params.set("year", state.year);
  if (state.month !== ALL_VALUE) params.set("month", state.month);
  if (state.venue !== ALL_VALUE) params.set("venue", state.venue);
  if (state.ticketStatus !== ALL_VALUE) params.set("status", state.ticketStatus);
  if (state.eventStatus !== ALL_VALUE) params.set("eventStatus", state.eventStatus);
  if (state.upcomingOnly) params.set("period", "upcoming");
  if (state.sort === "date-asc") params.set("sort", "asc");
  if (state.view) params.set("view", state.view);
  if (state.calendarMonth) params.set("cal", formatCalendarMonth(state.calendarMonth));
  return params.toString();
}

/** "/events" plus the serialized query, if any. */
export function eventListPath(state: EventListState): string {
  const qs = serializeEventListQuery(state);
  return qs ? `/events?${qs}` : "/events";
}

/** The search/filter fields — what "条件をリセット" clears. Sort, view and
 * calendar month are display preferences and survive a reset. */
type EventListFilters = Pick<
  EventListState,
  "query" | "year" | "month" | "venue" | "ticketStatus" | "eventStatus" | "upcomingOnly"
>;

export const EVENT_LIST_FILTER_DEFAULTS: EventListFilters = {
  query: DEFAULT_EVENT_LIST_STATE.query,
  year: DEFAULT_EVENT_LIST_STATE.year,
  month: DEFAULT_EVENT_LIST_STATE.month,
  venue: DEFAULT_EVENT_LIST_STATE.venue,
  ticketStatus: DEFAULT_EVENT_LIST_STATE.ticketStatus,
  eventStatus: DEFAULT_EVENT_LIST_STATE.eventStatus,
  upcomingOnly: DEFAULT_EVENT_LIST_STATE.upcomingOnly,
};

/** Whether any search/filter field differs from its default. */
export function hasActiveEventListFilters(state: EventListState): boolean {
  return (Object.keys(EVENT_LIST_FILTER_DEFAULTS) as (keyof EventListFilters)[]).some(
    (key) => state[key] !== EVENT_LIST_FILTER_DEFAULTS[key]
  );
}

/** `state` with every search/filter field back to its default. */
export function resetEventListFilters(state: EventListState): EventListState {
  return { ...state, ...EVENT_LIST_FILTER_DEFAULTS };
}
