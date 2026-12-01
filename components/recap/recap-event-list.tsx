import type { Event } from "@prisma/client";

import { formatEventDateOnly, formatEventMonthDay } from "@/lib/format";

export function RecapEventList({ events }: { events: Event[] }) {
  return (
    <div className="divide-y rounded-lg border">
      {events.map((event) => (
        <div key={event.id} className="flex items-center gap-3 px-4 py-2.5">
          <div className="w-20 shrink-0 whitespace-nowrap text-left text-sm text-muted-foreground sm:w-28">
            <span className="hidden sm:inline">{formatEventDateOnly(event)}</span>
            <span className="sm:hidden">{formatEventMonthDay(event)}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium [overflow-wrap:anywhere] sm:text-sm">{event.title}</p>
            <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{event.venue}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
