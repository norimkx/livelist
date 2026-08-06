import { createEvents, type DateArray, type EventAttributes } from "ics";
import { fromZonedTime } from "date-fns-tz";
import type { Event } from "@prisma/client";

import { TICKET_STATUS_LABELS, googleMapsUrl } from "@/lib/constants";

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

function buildDescription(event: Event): string {
  const lines: string[] = [];

  const timeParts = [event.openTime ?? "未定", event.startTime ?? "未定", event.endTime ?? "未定"];
  lines.push(`【開場/開演/終演】 ${timeParts.join(" / ")}`);

  lines.push(`【出演】 ${event.artists.length > 0 ? event.artists.join(", ") : "-"}`);
  lines.push(`【チケット】 ${TICKET_STATUS_LABELS[event.ticketStatus]}`);
  lines.push(`【連番者】 ${event.companions.length > 0 ? event.companions.join(", ") : "-"}`);
  lines.push(`【会場マップ】 ${googleMapsUrl(event.venue)}`);

  if (event.memo && event.memo.trim()) {
    lines.push("【メモ】");
    lines.push(event.memo.trim());
  }

  return lines.join("\n");
}

function toEventAttributes(event: Event): EventAttributes {
  const dateOnly = dateParts(event.eventDate);
  const hasStartTime = !!event.startTime;

  const base = {
    uid: `${event.id}@livelist`,
    title: event.title,
    location: event.venue,
    description: buildDescription(event),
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

export function buildIcsCalendar(events: Event[]): string {
  const attributes = events.map(toEventAttributes);
  const { error, value } = createEvents(attributes);
  if (error || !value) {
    throw error ?? new Error("Failed to generate ICS calendar");
  }
  return value;
}
