import type { Event } from "@prisma/client";

import { formatEventDateOnly } from "@/lib/format";

export function RecapEventList({ events }: { events: Event[] }) {
  return (
    <div className="divide-y rounded-lg border">
      {events.map((event) => (
        <div key={event.id} className="flex items-center gap-3 px-4 py-2.5">
          <div className="w-28 shrink-0 whitespace-nowrap text-left text-sm text-muted-foreground">
            {formatEventDateOnly(event)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{event.title}</p>
            <p className="truncate text-xs text-muted-foreground">{event.venue}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
