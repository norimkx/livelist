"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { companionAmounts, formatYen, type Companion } from "@/lib/format";

export type { Companion } from "@/lib/format";

type CompanionListFieldProps = {
  value: Companion[];
  onChange: (value: Companion[]) => void;
  totalAmount: number | null;
  ticketCount: number | null;
};

const PLACEHOLDER_ROW: Companion = { id: "__placeholder__", name: "", reimbursed: false, amountOverride: null };

export function CompanionListField({ value, onChange, totalAmount, ticketCount }: CompanionListFieldProps) {
  const disabled = value.length === 0;
  const rows = React.useMemo(() => (disabled ? [PLACEHOLDER_ROW] : value), [disabled, value]);
  // Fallback amounts for rows without an explicit override — recomputed
  // whenever any row's override changes, since the remaining total is
  // split across whichever rows are still unoverridden.
  const fallbackAmounts = React.useMemo(
    () => companionAmounts(totalAmount, ticketCount, rows),
    [totalAmount, ticketCount, rows]
  );

  function updateAt(index: number, patch: Partial<Companion>) {
    onChange(value.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>連番者</Label>
      <div className="space-y-2">
        {rows.map((companion, index) => (
          <div key={companion.id} className="flex items-center gap-1.5">
            <Input
              value={companion.name}
              onChange={(e) => updateAt(index, { name: e.target.value })}
              placeholder="氏名 (任意)"
              className="flex-1"
              disabled={disabled}
            />
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              value={companion.amountOverride ?? ""}
              onChange={(e) =>
                updateAt(index, { amountOverride: e.target.value === "" ? null : Number(e.target.value) })
              }
              placeholder={fallbackAmounts[index] != null ? formatYen(fallbackAmounts[index]!) : "金額"}
              aria-label="連番者の金額"
              className="w-24 shrink-0"
              disabled={disabled}
            />
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Checkbox
                checked={companion.reimbursed}
                onCheckedChange={(checked) => updateAt(index, { reimbursed: checked === true })}
                disabled={disabled}
              />
              精算済み
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
