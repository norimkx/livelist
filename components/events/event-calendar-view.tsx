"use client";

import * as React from "react";
import Link from "next/link";
import type { Event } from "@prisma/client";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EVENT_STATUS_LABELS, TICKET_STATUS_BADGE_CLASS } from "@/lib/constants";
import { toJstMidnightUtc } from "@/lib/format";
import { addMonths, buildMonthGrid, dateKey, type MonthCursor } from "@/lib/calendar-grid";
import { eventEditPath } from "@/lib/event-url";

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
const MAX_VISIBLE_PER_DAY = 3;

export function EventCalendarView({
  events,
  month,
  onMonthChange,
}: {
  events: Event[];
  /** Displayed month; null = the current (JST) month. Owned by the parent so it can live in the URL. */
  month: MonthCursor | null;
  /** Called with null when moving to the current month, so the default stays out of the URL. */
  onMonthChange: (month: MonthCursor | null) => void;
}) {
  // eventDate is stored as UTC-midnight representing a JST calendar day, so
  // "today" is derived the same way as everywhere else in the app.
  const today = React.useMemo(() => toJstMidnightUtc(new Date()), []);
  const thisMonth: MonthCursor = { year: today.getUTCFullYear(), month: today.getUTCMonth() };
  const cursor = month ?? thisMonth;

  function setCursor(next: MonthCursor) {
    onMonthChange(next.year === thisMonth.year && next.month === thisMonth.month ? null : next);
  }

  const todayKey = dateKey(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());

  const eventsByDay = React.useMemo(() => {
    const map = new Map<string, Event[]>();
    for (const e of events) {
      const d = new Date(e.eventDate);
      const key = dateKey(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      const list = map.get(key);
      if (list) {
        list.push(e);
      } else {
        map.set(key, [e]);
      }
    }
    // Always show a day's events earliest-first, independent of the
    // date-asc/date-desc sort applied to the list/card views.
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.startTime === b.startTime) return 0;
        if (a.startTime === null) return 1;
        if (b.startTime === null) return -1;
        return a.startTime < b.startTime ? -1 : 1;
      });
    }
    return map;
  }, [events]);

  const cells = React.useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor.year, cursor.month]);

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="flex items-center justify-between border-b p-3">
        <h3 className="text-sm font-semibold">
          {cursor.year}年{cursor.month + 1}月
        </h3>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" aria-label="前の月" onClick={() => setCursor(addMonths(cursor, -1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onMonthChange(null)}
          >
            今日
          </Button>
          <Button variant="outline" size="sm" aria-label="次の月" onClick={() => setCursor(addMonths(cursor, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-1.5">
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const y = d.getUTCFullYear();
          const m = d.getUTCMonth();
          const day = d.getUTCDate();
          const key = dateKey(y, m, day);
          const dayEvents = eventsByDay.get(key) ?? [];
          const inMonth = m === cursor.month;
          const isToday = key === todayKey;

          return (
            <div key={key} className={cn("min-h-[6.5rem] border-b border-r p-1", !inMonth && "bg-muted/30")}>
              <p className="mb-1 text-xs">
                <span
                  className={cn(
                    "inline-flex h-5 w-5 items-center justify-center rounded-full",
                    !inMonth && "text-muted-foreground/50",
                    isToday && "bg-primary font-semibold text-primary-foreground"
                  )}
                >
                  {day}
                </span>
              </p>
              <div className="space-y-0.5">
                {dayEvents.slice(0, MAX_VISIBLE_PER_DAY).map((event) => (
                  <Link
                    key={event.id}
                    href={eventEditPath(event.id)}
                    className={cn(
                      "block w-full rounded px-1 py-0.5 text-left text-[11px] leading-tight hover:opacity-80",
                      "line-clamp-2 sm:line-clamp-none sm:truncate",
                      TICKET_STATUS_BADGE_CLASS[event.ticketStatus]
                    )}
                  >
                    {event.startTime && (
                      <span className="hidden tabular-nums sm:inline">{event.startTime} </span>
                    )}
                    {event.eventStatus && `[${EVENT_STATUS_LABELS[event.eventStatus]}] `}
                    {event.title}
                  </Link>
                ))}
                {dayEvents.length > MAX_VISIBLE_PER_DAY && (
                  <p className="px-1 text-[11px] text-muted-foreground">
                    +{dayEvents.length - MAX_VISIBLE_PER_DAY}件
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
