"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Event } from "@prisma/client";
import { MapPin, Pencil, Trash2, Users, Mic2 } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TICKET_STATUS_BADGE_CLASS, TICKET_STATUS_LABELS, googleMapsUrl } from "@/lib/constants";
import { deleteEvent } from "@/app/actions/events";
import { useToast } from "@/components/ui/toast-provider";
import { formatEventDate } from "@/lib/format";

export function EventCard({ event, onEdit }: { event: Event; onEdit: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    if (!confirm(`「${event.title}」を削除しますか？`)) return;
    setDeleting(true);
    const result = await deleteEvent(event.id);
    setDeleting(false);
    if (!result.ok) {
      toast(result.error, "error");
      return;
    }
    toast("ライブ記録を削除しました", "success");
    router.refresh();
  }

  return (
    <Card className="flex flex-col">
      <CardContent className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">{formatEventDate(event)}</p>
            <h3 className="font-semibold leading-snug">{event.title}</h3>
          </div>
          <Badge className={TICKET_STATUS_BADGE_CLASS[event.ticketStatus]} variant="outline">
            {TICKET_STATUS_LABELS[event.ticketStatus]}
          </Badge>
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

        {event.artists.length > 0 && (
          <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Mic2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>{event.artists.join(" / ")}</span>
          </div>
        )}

        {event.companions.length > 0 && (
          <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <Users className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>{event.companions.join(", ")}</span>
          </div>
        )}

        {event.memo && (
          <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground border-t pt-2">
            {event.memo}
          </p>
        )}

        <div className="mt-auto flex justify-end gap-1 pt-2">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" />
            編集
          </Button>
          <Button variant="ghost" size="sm" onClick={handleDelete} disabled={deleting}>
            <Trash2 className="h-3.5 w-3.5" />
            削除
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
