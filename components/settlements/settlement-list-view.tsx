"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { EVENT_STATUS_BADGE_CLASS, EVENT_STATUS_LABELS } from "@/lib/constants";
import { formatEventDateOnly, formatYen } from "@/lib/format";
import type { SettlementRow } from "@/lib/settlements";
import { useToggleSettlement } from "@/components/settlements/use-toggle-settlement";
import { companionDisplayName } from "@/components/settlements/format";
import { eventEditPath } from "@/lib/event-url";

export function SettlementListView({ rows }: { rows: SettlementRow[] }) {
  const { pendingKey, handleToggle } = useToggleSettlement();

  return (
    <div className="divide-y rounded-lg border">
      {rows.map((row) => {
        const key = `${row.eventId}-${row.companionId}`;
        return (
          // Same stretched-link pattern as settlement-card.tsx: the title's
          // ::after covers the row, and the checkbox sits above it (z-10).
          <div key={key} className="relative flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/50">
            <div className="w-28 shrink-0 whitespace-nowrap text-left text-sm text-muted-foreground">
              {formatEventDateOnly(row)}
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <p className="truncate text-sm font-medium">
                <Link href={eventEditPath(row.eventId)} className="after:absolute after:inset-0">
                  {row.title}
                </Link>
              </p>
              {row.eventStatus && (
                <Badge
                  className={`shrink-0 whitespace-nowrap ${EVENT_STATUS_BADGE_CLASS[row.eventStatus]}`}
                  variant="outline"
                >
                  {EVENT_STATUS_LABELS[row.eventStatus]}
                </Badge>
              )}
            </div>
            <div className="w-28 shrink-0 truncate text-sm text-muted-foreground">
              {companionDisplayName(row.companionName)}
            </div>
            <div className="w-20 shrink-0 text-right text-sm tabular-nums">
              {row.amount == null ? "-" : formatYen(row.amount)}
            </div>
            <label className="relative z-10 flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Checkbox
                checked={row.reimbursed}
                disabled={pendingKey === key}
                onCheckedChange={(checked) => handleToggle(row.eventId, row.companionId, checked === true)}
              />
              精算済み
            </label>
          </div>
        );
      })}
    </div>
  );
}
