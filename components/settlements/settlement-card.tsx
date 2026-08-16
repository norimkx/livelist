"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { formatEventDateOnly, formatYen } from "@/lib/format";
import type { SettlementRow } from "@/lib/settlements";
import { useToggleSettlement } from "@/components/settlements/use-toggle-settlement";
import { companionDisplayName } from "@/components/settlements/format";

export function SettlementCardList({ rows }: { rows: SettlementRow[] }) {
  const { pendingKey, handleToggle } = useToggleSettlement();

  return (
    <div className="grid gap-3">
      {rows.map((row) => {
        const key = `${row.eventId}-${row.companionId}`;
        return (
          <Card key={key}>
            <CardContent className="flex flex-col gap-2 p-4">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{formatEventDateOnly(row)}</p>
                <h3 className="break-words font-semibold leading-snug">{row.title}</h3>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm text-muted-foreground">{companionDisplayName(row.companionName)}</p>
                <p className="shrink-0 text-sm font-semibold tabular-nums">
                  {row.amount == null ? "-" : formatYen(row.amount)}
                </p>
              </div>
              <div className="flex justify-end pt-1">
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Checkbox
                    checked={row.reimbursed}
                    disabled={pendingKey === key}
                    onCheckedChange={(checked) => handleToggle(row.eventId, row.companionId, checked === true)}
                  />
                  精算済み
                </label>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
