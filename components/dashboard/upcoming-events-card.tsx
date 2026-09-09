import Link from "next/link";
import type { Event } from "@prisma/client";

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  EVENT_STATUS_BADGE_CLASS,
  EVENT_STATUS_LABELS,
  TICKET_STATUS_BADGE_CLASS,
  TICKET_STATUS_LABELS,
} from "@/lib/constants";
import { formatEventDate } from "@/lib/format";

export function UpcomingEventsCard({ events }: { events: Event[] }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-sm font-semibold text-foreground">直近の予定</CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">予定されているライブはありません</p>
        ) : (
          <ul className="divide-y">
            {events.map((event) => (
              <li key={event.id} className="flex items-start justify-between gap-2 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{formatEventDate(event)}</p>
                  <p className="truncate text-sm font-medium">{event.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{event.venue}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {event.eventStatus && (
                    <Badge
                      className={`whitespace-nowrap ${EVENT_STATUS_BADGE_CLASS[event.eventStatus]}`}
                      variant="outline"
                    >
                      {EVENT_STATUS_LABELS[event.eventStatus]}
                    </Badge>
                  )}
                  <Badge
                    className={`whitespace-nowrap ${TICKET_STATUS_BADGE_CLASS[event.ticketStatus]}`}
                    variant="outline"
                  >
                    {TICKET_STATUS_LABELS[event.ticketStatus]}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <CardFooter>
        <Link href="/events?period=upcoming&sort=asc" className="text-sm text-primary hover:underline">
          さらに表示 →
        </Link>
      </CardFooter>
    </Card>
  );
}
