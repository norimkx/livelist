"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ExternalLink, Plus, X } from "lucide-react";

import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LINK_LABEL_PRESETS } from "@/lib/constants";
import { isValidUrl, type LinkItem } from "@/lib/links";

type LinkListFieldProps = {
  value: LinkItem[];
  onChange: (value: LinkItem[]) => void;
};

function moveItem<T>(arr: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= arr.length) return arr;
  const next = [...arr];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function LinkListField({ value, onChange }: LinkListFieldProps) {
  function addLink() {
    onChange([...value, { id: crypto.randomUUID(), url: "", label: "" }]);
  }

  function updateAt(index: number, patch: Partial<LinkItem>) {
    onChange(value.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  function removeAt(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function moveAt(index: number, direction: -1 | 1) {
    onChange(moveItem(value, index, direction));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label>リンク</Label>
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((link, index) => (
            <div key={link.id} className="flex items-start gap-1.5">
              <div className="flex flex-1 flex-col gap-1.5 sm:flex-row">
                <Input
                  value={link.url}
                  onChange={(e) => updateAt(index, { url: e.target.value })}
                  placeholder="https://..."
                  className="sm:flex-1"
                />
                <AutocompleteInput
                  value={link.label}
                  onChange={(v) => updateAt(index, { label: v })}
                  suggestions={[...LINK_LABEL_PRESETS]}
                  placeholder="ラベル"
                  className="sm:w-32"
                />
              </div>
              <div className="flex shrink-0 flex-col sm:flex-row sm:items-center">
                <div className="flex items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={!isValidUrl(link.url)}
                    onClick={() => window.open(link.url, "_blank", "noopener,noreferrer")}
                    aria-label="リンクを開く"
                  >
                    <ExternalLink className="h-4 w-4" />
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
                <div className="flex items-center">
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
                    disabled={index === 0}
                    onClick={() => moveAt(index, -1)}
                    aria-label="上に移動"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Button type="button" variant="outline" size="sm" onClick={addLink}>
        <Plus className="h-4 w-4" />
        リンクを追加
      </Button>
    </div>
  );
}
