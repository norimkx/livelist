"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { formatEventDateOnly, formatYen } from "@/lib/format";
import type { SettlementRow } from "@/lib/settlements";
import { useToggleSettlement } from "@/components/settlements/use-toggle-settlement";
import { companionDisplayName } from "@/components/settlements/format";

export function SettlementListView({ rows }: { rows: SettlementRow[] }) {
  const { pendingKey, handleToggle } = useToggleSettlement();

  return (
    <div className="divide-y rounded-lg border">
      {rows.map((row) => {
        const key = `${row.eventId}-${row.companionId}`;
        return (
          <div key={key} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/50">
            <div className="w-28 shrink-0 whitespace-nowrap text-left text-sm text-muted-foreground">
              {formatEventDateOnly(row)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{row.title}</p>
            </div>
            <div className="w-28 shrink-0 truncate text-sm text-muted-foreground">
              {companionDisplayName(row.companionName)}
            </div>
            <div className="w-20 shrink-0 text-right text-sm tabular-nums">
              {row.amount == null ? "-" : formatYen(row.amount)}
            </div>
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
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
