"use client";

import * as React from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { filterSettlementRows, type SettlementFilter, type SettlementRow } from "@/lib/settlements";
import { useIsMobile } from "@/components/events/use-is-mobile";
import { SettlementListView } from "@/components/settlements/settlement-list-view";
import { SettlementCardList } from "@/components/settlements/settlement-card";

const FILTER_OPTIONS: { value: SettlementFilter; label: string }[] = [
  { value: "UNSETTLED", label: "未精算" },
  { value: "SETTLED", label: "精算済み" },
  { value: "ALL", label: "すべて" },
];

export function SettlementsPageClient({ initialRows }: { initialRows: SettlementRow[] }) {
  const [filter, setFilter] = React.useState<SettlementFilter>("UNSETTLED");
  const isMobile = useIsMobile();

  const rows = React.useMemo(() => filterSettlementRows(initialRows, filter), [initialRows, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filter} onValueChange={(v) => setFilter(v as SettlementFilter)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="精算状況" />
          </SelectTrigger>
          <SelectContent>
            {FILTER_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-sm text-muted-foreground">{rows.length}件</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
          該当する精算対象がありません
        </div>
      ) : isMobile ? (
        <SettlementCardList rows={rows} />
      ) : (
        <SettlementListView rows={rows} />
      )}
    </div>
  );
}
