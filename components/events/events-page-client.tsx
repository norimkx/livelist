"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Event, TicketStatus } from "@prisma/client";
import { Search, Plus, ArrowUpDown, CalendarClock, LayoutGrid, List, CalendarDays } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TICKET_STATUS_OPTIONS } from "@/lib/constants";
import { toJstMidnightUtc } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EventFormDialog } from "@/components/events/event-form-dialog";
import { EventCard } from "@/components/events/event-card";
import { EventListView } from "@/components/events/event-list-view";
import { EventCalendarView } from "@/components/events/event-calendar-view";
import { useIsMobile } from "@/components/events/use-is-mobile";

type SortOrder = "date-desc" | "date-asc";
type ViewMode = "calendar" | "list" | "card";

const ALL = "__all__";
const PENDING_STATUS = "PENDING";

const VIEW_MODE_OPTIONS: { value: ViewMode; label: string; icon: typeof CalendarDays }[] = [
  { value: "calendar", label: "カレンダー", icon: CalendarDays },
  { value: "list", label: "一覧", icon: List },
  { value: "card", label: "カード", icon: LayoutGrid },
];

export type EventsInitialFilters = {
  year?: string;
  status?: string;
  upcoming?: boolean;
  view?: "list";
  sort?: SortOrder;
};

export function EventsPageClient({
  initialEvents,
  initialFilters,
}: {
  initialEvents: Event[];
  initialFilters?: EventsInitialFilters;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [year, setYear] = React.useState<string>(initialFilters?.year ?? ALL);
  const [month, setMonth] = React.useState<string>(ALL);
  const [venue, setVenue] = React.useState<string>(ALL);
  const [ticketStatus, setTicketStatus] = React.useState<string>(initialFilters?.status ?? ALL);
  const [upcomingOnly, setUpcomingOnly] = React.useState(initialFilters?.upcoming ?? false);
  const [sort, setSort] = React.useState<SortOrder>(initialFilters?.sort ?? "date-desc");
  const [viewMode, setViewMode] = React.useState<ViewMode>(initialFilters?.view ?? "calendar");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Event | null>(null);
  const isMobile = useIsMobile();

  // The list view's columns don't fit a phone-width screen, so it's not a
  // valid choice on mobile — fall back to card (the closest equivalent) if
  // a resize lands there, or if the page was reached with ?view=list.
  React.useEffect(() => {
    if (isMobile && viewMode === "list") {
      setViewMode("card");
    }
  }, [isMobile, viewMode]);

  const visibleViewModeOptions = isMobile
    ? VIEW_MODE_OPTIONS.filter((opt) => opt.value !== "list")
    : VIEW_MODE_OPTIONS;
  const effectiveViewMode = isMobile && viewMode === "list" ? "card" : viewMode;

  const years = React.useMemo(() => {
    const set = new Set(initialEvents.map((e) => new Date(e.eventDate).getUTCFullYear()));
    return Array.from(set).sort((a, b) => b - a);
  }, [initialEvents]);

  const venues = React.useMemo(() => {
    return Array.from(new Set(initialEvents.map((e) => e.venue))).sort();
  }, [initialEvents]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = toJstMidnightUtc(new Date());
    let list = initialEvents.filter((e) => {
      if (q) {
        const matches = e.title.toLowerCase().includes(q) || e.venue.toLowerCase().includes(q);
        if (!matches) return false;
      }
      const d = new Date(e.eventDate);
      if (year !== ALL && d.getUTCFullYear() !== Number(year)) return false;
      if (month !== ALL && d.getUTCMonth() + 1 !== Number(month)) return false;
      if (venue !== ALL && e.venue !== venue) return false;
      if (ticketStatus === PENDING_STATUS) {
        if (e.ticketStatus !== "NOT_PURCHASED" && e.ticketStatus !== "APPLIED") return false;
      } else if (ticketStatus !== ALL && e.ticketStatus !== (ticketStatus as TicketStatus)) {
        return false;
      }
      if (upcomingOnly && d < today) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      const dateDiff = new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
      if (dateDiff !== 0) return sort === "date-asc" ? dateDiff : -dateDiff;

      // Same-day events: order by start time too, direction-matched with the
      // date sort. Events without a start time always sort last within the day.
      if (a.startTime === b.startTime) return 0;
      if (a.startTime === null) return 1;
      if (b.startTime === null) return -1;
      const timeDiff = a.startTime < b.startTime ? -1 : 1;
      return sort === "date-asc" ? timeDiff : -timeDiff;
    });

    return list;
  }, [initialEvents, query, year, month, venue, ticketStatus, upcomingOnly, sort]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(event: Event) {
    setEditing(event);
    setFormOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="タイトル・会場で検索"
            className="pl-8"
          />
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          新規登録
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={year} onValueChange={setYear}>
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

        <Select value={month} onValueChange={setMonth}>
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

        <Select value={venue} onValueChange={setVenue}>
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

        <Select value={ticketStatus} onValueChange={setTicketStatus}>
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

        <Button
          variant={upcomingOnly ? "default" : "outline"}
          size="sm"
          onClick={() => setUpcomingOnly((v) => !v)}
        >
          <CalendarClock className="h-4 w-4" />
          今後の予定のみ
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setSort((s) => (s === "date-desc" ? "date-asc" : "date-desc"))}
        >
          <ArrowUpDown className="h-4 w-4" />
          {sort === "date-desc" ? "日付 新しい順" : "日付 古い順"}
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
        <EventCalendarView events={filtered} onEdit={openEdit} />
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
          該当するライブ記録がありません
        </div>
      ) : effectiveViewMode === "list" ? (
        <EventListView events={filtered} onEdit={openEdit} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event) => (
            <EventCard key={event.id} event={event} onEdit={() => openEdit(event)} />
          ))}
        </div>
      )}

      <EventFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        event={editing}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
