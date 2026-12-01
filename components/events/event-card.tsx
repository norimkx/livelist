"use client";

import Link from "next/link";
import type { Event } from "@prisma/client";
import { ExternalLink, MapPin, Pencil, Trash2 } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EVENT_STATUS_BADGE_CLASS,
  EVENT_STATUS_LABELS,
  TICKET_STATUS_BADGE_CLASS,
  TICKET_STATUS_LABELS,
  googleMapsUrl,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useDeleteEvent } from "@/components/events/use-delete-event";
import { formatEventDate } from "@/lib/format";
import { parseLinks } from "@/lib/links";
import { eventEditPath } from "@/lib/event-url";

export function EventCard({ event }: { event: Event }) {
  const { deletingId, handleDelete } = useDeleteEvent();
  const deleting = deletingId === event.id;
  const links = parseLinks(event.links);

  return (
    <Card className="flex flex-col">
      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{formatEventDate(event)}</p>
            <h3 className="font-semibold leading-snug">{event.title}</h3>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {event.eventStatus && (
              <Badge
                className={cn("whitespace-nowrap", EVENT_STATUS_BADGE_CLASS[event.eventStatus])}
                variant="outline"
              >
                {EVENT_STATUS_LABELS[event.eventStatus]}
              </Badge>
            )}
            <Badge
              className={cn("whitespace-nowrap", TICKET_STATUS_BADGE_CLASS[event.ticketStatus])}
              variant="outline"
            >
              {TICKET_STATUS_LABELS[event.ticketStatus]}
            </Badge>
          </div>
        </div>

        <a
          href={googleMapsUrl(event.venue)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 text-sm text-primary hover:underline w-fit"
        >
          <MapPin className="h-3.5 w-3.5" />
          {event.venue}
        </a>

        {links.length > 0 && (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-sm text-primary hover:underline w-fit"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {link.label}
              </a>
            ))}
          </div>
        )}

        {event.memo && (
          <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground border-t pt-2">
            {event.memo}
          </p>
        )}

        <div className="mt-auto flex justify-end gap-1 pt-2">
          <Button variant="ghost" size="sm" asChild>
            <Link href={eventEditPath(event.id)}>
              <Pencil className="h-3.5 w-3.5" />
              編集
            </Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => handleDelete(event)} disabled={deleting}>
            <Trash2 className="h-3.5 w-3.5" />
            削除
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
