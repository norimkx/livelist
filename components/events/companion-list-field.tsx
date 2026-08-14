"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type Companion = { id: string; name: string; reimbursed: boolean };

type CompanionListFieldProps = {
  value: Companion[];
  onChange: (value: Companion[]) => void;
};

function moveItem<T>(arr: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= arr.length) return arr;
  const next = [...arr];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function CompanionListField({ value, onChange }: CompanionListFieldProps) {
  function addCompanion() {
    onChange([...value, { id: crypto.randomUUID(), name: "", reimbursed: false }]);
  }

  function updateAt(index: number, patch: Partial<Companion>) {
    onChange(value.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  function removeAt(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function moveAt(index: number, direction: -1 | 1) {
    onChange(moveItem(value, index, direction));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>連番者</Label>
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((companion, index) => (
            <div key={companion.id} className="flex items-center gap-1.5">
              <Input
                value={companion.name}
                onChange={(e) => updateAt(index, { name: e.target.value })}
                placeholder="氏名"
                className="flex-1"
              />
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                <Checkbox
                  checked={companion.reimbursed}
                  onCheckedChange={(checked) => updateAt(index, { reimbursed: checked === true })}
                />
                清算済み
              </label>
              <div className="flex shrink-0 items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={index === 0}
                  onClick={() => moveAt(index, -1)}
                  aria-label="上に移動"
                >
                  <ChevronUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={index === value.length - 1}
                  onClick={() => moveAt(index, 1)}
                  aria-label="下に移動"
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => removeAt(index)}
                  aria-label="削除"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={addCompanion}>
        <Plus className="h-4 w-4" />
        連番者を追加
      </Button>
    </div>
  );
}
