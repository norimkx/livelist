"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Event } from "@prisma/client";
import { Search, Plus, ArrowUpDown, CalendarClock, LayoutGrid, List, CalendarDays, RotateCcw } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EVENT_STATUS_OPTIONS, TICKET_STATUS_OPTIONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  ALL_VALUE as ALL,
  NONE_EVENT_STATUS,
  NOT_CANCELLED_EVENT_STATUS,
  PENDING_STATUS,
  filterEvents,
  sortEvents,
} from "@/lib/event-filters";
import {
  eventListPath,
  hasActiveEventListFilters,
  parseEventListQuery,
  resetEventListFilters,
  type EventListState,
  type EventViewMode,
} from "@/lib/event-list-query";
import { NEW_EVENT_PATH } from "@/lib/event-url";
import { EventCard } from "@/components/events/event-card";
import { EventListView } from "@/components/events/event-list-view";
import { EventCalendarView } from "@/components/events/event-calendar-view";
import { useIsMobile } from "@/components/events/use-is-mobile";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";

const VIEW_MODE_OPTIONS: { value: EventViewMode; label: string; icon: typeof CalendarDays }[] = [
  { value: "list", label: "一覧", icon: List },
  { value: "card", label: "カード", icon: LayoutGrid },
  { value: "calendar", label: "カレンダー", icon: CalendarDays },
];

export function EventsPageClient({ initialEvents }: { initialEvents: Event[] }) {
  const searchParams = useSearchParams();
  // All filter/sort/view state lives in one object mirrored into the URL
  // query (lib/event-list-query.ts), so coming back from an event's edit
  // page — which remounts this component — restores the same view. It's
  // seeded from the URL only on mount; afterwards state is the source of
  // truth and the URL just follows it.
  const [state, setState] = React.useState<EventListState>(() => parseEventListQuery(searchParams));
  const { query, year, month, venue, ticketStatus, eventStatus, upcomingOnly, sort, view, calendarMonth } = state;
  const update = React.useCallback(
    (patch: Partial<EventListState>) => setState((prev) => ({ ...prev, ...patch })),
    []
  );
  const isMobile = useIsMobile();

  // replaceState rather than router.replace: no server round trip and no
  // extra history entry per keystroke/filter change. Next.js (14.1+) syncs
  // native history calls into useSearchParams/its router state.
  React.useEffect(() => {
    if (window.location.pathname !== "/events") return;
    const next = eventListPath(state);
    if (window.location.pathname + window.location.search !== next) {
      window.history.replaceState(null, "", next);
    }
  }, [state]);

  // The list view's columns don't fit a phone-width screen, so it's not a
  // valid choice on mobile — card (the closest equivalent) is the default
  // there and stands in for an explicit "list" too.
  const defaultViewMode: EventViewMode = isMobile ? "card" : "list";
  const effectiveViewMode: EventViewMode = isMobile && view === "list" ? "card" : (view ?? defaultViewMode);

  function setViewMode(next: EventViewMode) {
    // The device default is stored as null so it stays out of the URL.
    update({ view: next === defaultViewMode ? null : next });
  }

  const visibleViewModeOptions = isMobile
    ? VIEW_MODE_OPTIONS.filter((opt) => opt.value !== "list")
    : VIEW_MODE_OPTIONS;

  const years = React.useMemo(() => {
    const set = new Set(initialEvents.map((e) => new Date(e.eventDate).getUTCFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [initialEvents]);

  const venues = React.useMemo(() => {
    return Array.from(new Set(initialEvents.map((e) => e.venue))).sort();
  }, [initialEvents]);

  const filtered = React.useMemo(() => {
    return sortEvents(
      filterEvents(initialEvents, { query, year, month, venue, ticketStatus, eventStatus, upcomingOnly }),
      sort
    );
  }, [initialEvents, query, year, month, venue, ticketStatus, eventStatus, upcomingOnly, sort]);

  return (
    // Bottom padding keeps the last item clear of the fixed ScrollToTopButton
    // when scrolled all the way down (button top: 3.5rem above the mobile
    // bottom nav / 4rem above the viewport bottom on sm+, see that component).
    <div className="space-y-4 pb-8 sm:pb-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder="タイトル・会場で検索"
            className="pl-8"
          />
        </div>
        <Button asChild>
          <Link href={NEW_EVENT_PATH}>
            <Plus className="h-4 w-4" />
            新規登録
          </Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={year} onValueChange={(v) => update({ year: v })}>
          <SelectTrigger className="w-fit">
            <SelectValue placeholder="年" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>すべての年</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}年
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={month} onValueChange={(v) => update({ month: v })}>
          <SelectTrigger className="w-fit">
            <SelectValue placeholder="月" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>すべての月</SelectItem>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <SelectItem key={m} value={String(m)}>
                {m}月
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={venue} onValueChange={(v) => update({ venue: v })}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="会場" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>すべての会場</SelectItem>
            {venues.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={ticketStatus} onValueChange={(v) => update({ ticketStatus: v })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="チケット状況" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>すべての状況</SelectItem>
            <SelectItem value={PENDING_STATUS}>未購入・申込中</SelectItem>
            {TICKET_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={eventStatus} onValueChange={(v) => update({ eventStatus: v })}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="開催状況" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>すべての開催状況</SelectItem>
            <SelectItem value={NOT_CANCELLED_EVENT_STATUS}>中止・延期を除く</SelectItem>
            <SelectItem value={NONE_EVENT_STATUS}>通常開催のみ</SelectItem>
            {EVENT_STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant={upcomingOnly ? "default" : "outline"}
          size="sm"
          onClick={() => update({ upcomingOnly: !upcomingOnly })}
        >
          <CalendarClock className="h-4 w-4" />
          今後の予定のみ
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => update({ sort: sort === "date-desc" ? "date-asc" : "date-desc" })}
        >
          <ArrowUpDown className="h-4 w-4" />
          {sort === "date-desc" ? "日付 新しい順" : "日付 古い順"}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          disabled={!hasActiveEventListFilters(state)}
          onClick={() => setState(resetEventListFilters)}
        >
          <RotateCcw className="h-4 w-4" />
          条件をリセット
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{filtered.length}件</span>
          <div className="flex rounded-md border p-0.5">
            {visibleViewModeOptions.map(({ value, label, icon: Icon }) => (
              <Button
                key={value}
                type="button"
                variant="ghost"
                size="sm"
                aria-label={label}
                onClick={() => setViewMode(value)}
                className={cn("h-7 px-2", effectiveViewMode === value && "bg-accent text-accent-foreground")}
              >
                <Icon className="h-4 w-4" />
              </Button>
            ))}
          </div>
        </div>
      </div>

      {effectiveViewMode === "calendar" ? (
        <EventCalendarView
          events={filtered}
          month={calendarMonth}
          onMonthChange={(m) => update({ calendarMonth: m })}
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
          該当するライブ記録がありません
        </div>
      ) : effectiveViewMode === "list" ? (
        <EventListView events={filtered} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}

      <ScrollToTopButton />
    </div>
  );
}
