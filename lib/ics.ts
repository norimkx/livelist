import { createEvents, type DateArray, type EventAttributes } from "ics";
import { fromZonedTime } from "date-fns-tz";
import type { Event } from "@prisma/client";

import { eventEditUrl } from "@/lib/event-url";
import { EVENT_STATUS_ICS_TITLE_PREFIX, TICKET_STATUS_ICS_PREFIX, TICKET_STATUS_LABELS } from "@/lib/constants";

const TIME_ZONE = "Asia/Tokyo";
const DEFAULT_DURATION_HOURS = 2;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** eventDate is stored as a UTC-midnight Date representing a JST calendar day. */
function dateParts(eventDate: Date): { y: number; m: number; d: number } {
  return {
    y: eventDate.getUTCFullYear(),
    m: eventDate.getUTCMonth() + 1,
    d: eventDate.getUTCDate(),
  };
}

function addDays(parts: { y: number; m: number; d: number }, days: number) {
  const d = new Date(Date.UTC(parts.y, parts.m - 1, parts.d + days));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

/** Converts a JST wall-clock date + "HH:mm" time into a UTC DateArray for the `ics` package. */
function toUtcDateArray(parts: { y: number; m: number; d: number }, time: string): DateArray {
  const isoLocal = `${parts.y}-${pad(parts.m)}-${pad(parts.d)}T${time}:00`;
  const utc = fromZonedTime(isoLocal, TIME_ZONE);
  return [
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate(),
    utc.getUTCHours(),
    utc.getUTCMinutes(),
  ];
}

export type IcsOptions = {
  /** App origin (WEBAUTHN_ORIGIN). When set, each description ends with the event's edit page URL. */
  appOrigin?: string | null;
};

function buildDescription(event: Event, options: IcsOptions): string {
  const lines: string[] = [];

  const timeParts = [event.openTime ?? "未定", event.startTime ?? "未定", event.endTime ?? "未定"];
  lines.push(`【開場/開演/終演】 ${timeParts.join(" / ")}`);

  lines.push(`【チケット】 ${TICKET_STATUS_LABELS[event.ticketStatus]}`);

  // A bare URL rather than an HTML link: DESCRIPTION is plain text, and Apple
  // Calendar never renders HTML (it does auto-link a bare URL). Skipped without
  // an origin, since a relative URL is useless inside a calendar app.
  if (options.appOrigin) {
    lines.push(eventEditUrl(event.id, options.appOrigin));
  }

  return lines.join("\n");
}

function toEventAttributes(event: Event, options: IcsOptions): EventAttributes {
  const dateOnly = dateParts(event.eventDate);
  const hasStartTime = !!event.startTime;

  // eventStatus supersedes ticketStatus for the prefix — once an event is
  // postponed/cancelled/not-attended, the ticket status alone is no longer
  // meaningful (e.g. a still-"未購入" event that got cancelled can no longer
  // be purchased anyway).
  const prefix = event.eventStatus
    ? EVENT_STATUS_ICS_TITLE_PREFIX[event.eventStatus]
    : TICKET_STATUS_ICS_PREFIX[event.ticketStatus];
  const title = [prefix, event.title].filter(Boolean).join(" ");

  const base = {
    uid: `${event.id}@livelist`,
    title,
    location: event.venue,
    description: buildDescription(event, options),
    calName: "LiveList",
    productId: "LiveList/ics",
  };

  if (!hasStartTime) {
    return {
      ...base,
      start: [dateOnly.y, dateOnly.m, dateOnly.d],
      duration: { days: 1 },
    };
  }

  const start = toUtcDateArray(dateOnly, event.startTime as string);
  const startOutputType = { startInputType: "utc", startOutputType: "utc" } as const;

  if (event.endTime) {
    const endDateParts = event.isOvernightEnd ? addDays(dateOnly, 1) : dateOnly;
    const end = toUtcDateArray(endDateParts, event.endTime);
    return {
      ...base,
      start,
      end,
      ...startOutputType,
      endInputType: "utc",
      endOutputType: "utc",
    };
  }

  return {
    ...base,
    start,
    ...startOutputType,
    duration: { hours: DEFAULT_DURATION_HOURS },
  };
}

export function buildIcsCalendar(events: Event[], options: IcsOptions = {}): string {
  const attributes = events.map((event) => toEventAttributes(event, options));
  const { error, value } = createEvents(attributes);
  if (error || !value) {
    throw error ?? new Error("Failed to generate ICS calendar");
  }
  return value;
}
