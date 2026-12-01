"use client";

import Link from "next/link";
import type { Event } from "@prisma/client";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EVENT_STATUS_BADGE_CLASS,
  EVENT_STATUS_LABELS,
  TICKET_STATUS_BADGE_CLASS,
  TICKET_STATUS_LABELS,
} from "@/lib/constants";
import { formatEventDateOnly } from "@/lib/format";
import { useDeleteEvent } from "@/components/events/use-delete-event";
import { parseLinks } from "@/lib/links";
import { eventEditPath } from "@/lib/event-url";

export function EventListView({ events }: { events: Event[] }) {
  const { deletingId, handleDelete } = useDeleteEvent();

  return (
    <div className="divide-y rounded-lg border">
      {events.map((event) => {
        const links = parseLinks(event.links);
        return (
        <div
          key={event.id}
          className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/50"
        >
          <div className="w-28 shrink-0 whitespace-nowrap text-left text-sm text-muted-foreground">
            {formatEventDateOnly(event)}
          </div>
          <div className="w-12 shrink-0 text-center text-sm tabular-nums text-muted-foreground">
            {event.startTime ?? event.openTime ?? ""}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{event.title}</p>
            <p className="truncate text-xs text-muted-foreground">{event.venue}</p>
          </div>
          {links.length > 0 && (
            <div className="flex shrink-0 items-center gap-2">
              {links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 whitespace-nowrap text-xs text-primary hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  {link.label}
                </a>
              ))}
            </div>
          )}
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
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href={eventEditPath(event.id)} aria-label="編集">
                <Pencil className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="削除"
              onClick={() => handleDelete(event)}
              disabled={deletingId === event.id}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        );
      })}
    </div>
  );
}
