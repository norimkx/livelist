"use client";

import { Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CollapsibleSection } from "@/components/ui/collapsible-section";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { SAMPLE_FORM_EVENT as SAMPLE } from "@/components/about/sample-data";
import { CompanionListField } from "@/components/events/companion-list-field";
import { LinkListField } from "@/components/events/link-list-field";
import { EVENT_STATUS_OPTIONS, TICKET_STATUS_OPTIONS } from "@/lib/constants";
import { formatYen, perPersonAmount, selfAmount } from "@/lib/format";

const noop = () => {};

// A non-interactive replica of components/events/event-form.tsx filled with
// sample data, for the public introduction page. Built from the same UI
// primitives and layout classes (and the form's own companion/link field
// components, fed a no-op onChange) so it looks like the real form, but `inert`
// keeps it out of focus/clicks/the accessibility tree — it's a picture.
// Keep the field order in step with event-form.tsx when that form changes.
export function SampleEventForm() {
  const perPerson = perPersonAmount(SAMPLE.totalAmount, SAMPLE.ticketCount) ?? 0;
  const selfShare = selfAmount(SAMPLE.totalAmount, SAMPLE.ticketCount, SAMPLE.companions) ?? 0;

  return (
    <div inert className="pointer-events-none select-none space-y-4 rounded-lg border p-4 sm:p-6">
      <div className="space-y-1.5">
        <Label>
          タイトル<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
        </Label>
        <Input readOnly value={SAMPLE.title} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
            <Label className="w-14 shrink-0 sm:w-auto">
              開催日<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
            </Label>
            <DatePicker value={SAMPLE.eventDate} onChange={noop} />
          </div>
        </div>
        {(
          [
            ["開場", SAMPLE.openTime],
            ["開演", SAMPLE.startTime],
            ["終演", SAMPLE.endTime],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
            <Label className="w-14 shrink-0 sm:w-auto">{label}</Label>
            <Input type="time" className="appearance-none" readOnly value={value} />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Checkbox checked={false} />
        <Label className="font-normal text-muted-foreground">終演は翌日 (日付跨ぎ)</Label>
      </div>

      <div className="space-y-1.5">
        <Label>
          会場<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
        </Label>
        <Input readOnly value={SAMPLE.venue} />
      </div>

      <div className="space-y-1.5">
        <Label>チケット状況</Label>
        <RadioGroup value={SAMPLE.ticketStatus} className="flex flex-wrap gap-x-6 gap-y-2">
          {TICKET_STATUS_OPTIONS.map((opt) => (
            <div key={opt.value} className="flex items-center gap-2">
              <RadioGroupItem value={opt.value} />
              <Label className="font-normal">{opt.label}</Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      <div className="space-y-1.5">
        <Label>開催状況</Label>
        <RadioGroup value="NONE" className="flex flex-wrap gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <RadioGroupItem value="NONE" />
            <Label className="font-normal">開催</Label>
          </div>
          {EVENT_STATUS_OPTIONS.map((opt) => (
            <div key={opt.value} className="flex items-center gap-2">
              <RadioGroupItem value={opt.value} />
              <Label className="font-normal">{opt.label}</Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      <CollapsibleSection title="詳細情報" open onOpenChange={noop}>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>合計金額</Label>
            <Input type="number" readOnly value={SAMPLE.totalAmount} />
          </div>
          <div className="space-y-1.5">
            <Label>チケット枚数</Label>
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0">
                <Minus className="h-4 w-4" />
              </Button>
              <div className="flex h-9 flex-1 items-center justify-center rounded-md border border-input text-sm tabular-nums">
                {SAMPLE.ticketCount}
              </div>
              <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>自己負担額 {formatYen(selfShare)}</span>
          <span>割り勘 {formatYen(perPerson)}</span>
        </div>
        <CompanionListField
          value={SAMPLE.companions}
          onChange={noop}
          totalAmount={SAMPLE.totalAmount}
          ticketCount={SAMPLE.ticketCount}
        />
        <LinkListField value={SAMPLE.links} onChange={noop} />
        <div className="space-y-1.5">
          <Label>メモ</Label>
          <Textarea rows={2} readOnly value={SAMPLE.memo} />
        </div>
      </CollapsibleSection>

      <div className="flex justify-center gap-3">
        <Button type="button" variant="outline" className="min-w-28">
          キャンセル
        </Button>
        <Button type="button" className="min-w-28">
          更新する
        </Button>
      </div>
    </div>
  );
}
