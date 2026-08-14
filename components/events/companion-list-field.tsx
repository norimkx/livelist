"use client";

import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Companion } from "@/lib/format";

export type { Companion } from "@/lib/format";

type CompanionListFieldProps = {
  value: Companion[];
  onChange: (value: Companion[]) => void;
};

const PLACEHOLDER_ROW: Companion = { id: "__placeholder__", name: "", reimbursed: false };

export function CompanionListField({ value, onChange }: CompanionListFieldProps) {
  const disabled = value.length === 0;
  const rows = disabled ? [PLACEHOLDER_ROW] : value;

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
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Checkbox
                checked={companion.reimbursed}
                onCheckedChange={(checked) => updateAt(index, { reimbursed: checked === true })}
                disabled={disabled}
              />
              清算済み
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
