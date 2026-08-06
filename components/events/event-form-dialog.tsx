"use client";

import * as React from "react";
import type { Event, TicketStatus } from "@prisma/client";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/ui/date-picker";
import { TagInput } from "@/components/ui/tag-input";
import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { TICKET_STATUS_OPTIONS } from "@/lib/constants";
import { isValidTime, defaultEndTime, isOvernight } from "@/lib/time";
import { createEvent, updateEvent, listVenueSuggestions } from "@/app/actions/events";
import { useToast } from "@/components/ui/toast-provider";
import { Loader2 } from "lucide-react";

type EventFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: Event | null;
  onSaved?: () => void;
};

type FormState = {
  title: string;
  eventDate: Date | undefined;
  openTime: string;
  startTime: string;
  endTime: string;
  isOvernightEnd: boolean;
  venue: string;
  artists: string[];
  ticketStatus: TicketStatus;
  companions: string[];
  memo: string;
};

function emptyForm(): FormState {
  return {
    title: "",
    eventDate: undefined,
    openTime: "",
    startTime: "",
    endTime: "",
    isOvernightEnd: false,
    venue: "",
    artists: [],
    ticketStatus: "NOT_PURCHASED",
    companions: [],
    memo: "",
  };
}

function fromEvent(event: Event): FormState {
  return {
    title: event.title,
    eventDate: event.eventDate,
    openTime: event.openTime ?? "",
    startTime: event.startTime ?? "",
    endTime: event.endTime ?? "",
    isOvernightEnd: event.isOvernightEnd,
    venue: event.venue,
    artists: event.artists,
    ticketStatus: event.ticketStatus,
    companions: event.companions,
    memo: event.memo ?? "",
  };
}

export function EventFormDialog({ open, onOpenChange, event, onSaved }: EventFormDialogProps) {
  const { toast } = useToast();
  const [form, setForm] = React.useState<FormState>(() => (event ? fromEvent(event) : emptyForm()));
  const [venueSuggestions, setVenueSuggestions] = React.useState<string[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  // Tracks whether the overnight checkbox was set by the user directly,
  // so auto-derivation from start/end times doesn't clobber their choice.
  const overnightTouchedRef = React.useRef(false);

  React.useEffect(() => {
    if (open) {
      setForm(event ? fromEvent(event) : emptyForm());
      setErrors({});
      overnightTouchedRef.current = false;
      listVenueSuggestions().then(setVenueSuggestions);
    }
  }, [open, event]);

  function handleStartTimeChange(next: string) {
    setForm((prev) => {
      const shouldAutofillEnd = isValidTime(next) && !prev.endTime;
      const nextEnd = shouldAutofillEnd ? defaultEndTime(next) : prev.endTime;
      const nextOvernight =
        !overnightTouchedRef.current && isValidTime(next) && isValidTime(nextEnd)
          ? isOvernight(next, nextEnd)
          : prev.isOvernightEnd;
      return { ...prev, startTime: next, endTime: nextEnd, isOvernightEnd: nextOvernight };
    });
  }

  function handleEndTimeChange(next: string) {
    setForm((prev) => {
      const nextOvernight =
        !overnightTouchedRef.current && isValidTime(prev.startTime) && isValidTime(next)
          ? isOvernight(prev.startTime, next)
          : prev.isOvernightEnd;
      return { ...prev, endTime: next, isOvernightEnd: nextOvernight };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    const payload = {
      title: form.title,
      eventDate: form.eventDate as Date,
      openTime: form.openTime || null,
      startTime: form.startTime || null,
      endTime: form.endTime || null,
      isOvernightEnd: form.isOvernightEnd,
      venue: form.venue,
      artists: form.artists,
      ticketStatus: form.ticketStatus,
      companions: form.companions,
      memo: form.memo || null,
    };

    const result = event
      ? await updateEvent(event.id, payload)
      : await createEvent(payload);

    setSubmitting(false);

    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      toast(result.error, "error");
      return;
    }

    toast(event ? "ライブ記録を更新しました" : "ライブ記録を登録しました", "success");
    onOpenChange(false);
    onSaved?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{event ? "ライブ記録を編集" : "ライブ記録を登録"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">タイトル</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="例: TOUR 2026 〜開花〜"
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>開催日</Label>
            <DatePicker value={form.eventDate} onChange={(d) => setForm((p) => ({ ...p, eventDate: d }))} />
            {errors.eventDate && <p className="text-xs text-destructive">{errors.eventDate}</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="openTime">開場</Label>
              <Input
                id="openTime"
                type="time"
                value={form.openTime}
                onChange={(e) => setForm((p) => ({ ...p, openTime: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="startTime">開演</Label>
              <Input
                id="startTime"
                type="time"
                value={form.startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endTime">終演</Label>
              <Input
                id="endTime"
                type="time"
                value={form.endTime}
                onChange={(e) => handleEndTimeChange(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="overnight"
              checked={form.isOvernightEnd}
              onCheckedChange={(checked) => {
                overnightTouchedRef.current = true;
                setForm((p) => ({ ...p, isOvernightEnd: checked === true }));
              }}
            />
            <Label htmlFor="overnight" className="font-normal text-muted-foreground">
              終演は翌日（日付跨ぎ）
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue">会場名</Label>
            <AutocompleteInput
              value={form.venue}
              onChange={(v) => setForm((p) => ({ ...p, venue: v }))}
              suggestions={venueSuggestions}
              placeholder="例: 東京ガーデンシアター"
            />
            {errors.venue && <p className="text-xs text-destructive">{errors.venue}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>出演者（対バン可）</Label>
            <TagInput
              value={form.artists}
              onChange={(artists) => setForm((p) => ({ ...p, artists }))}
              placeholder="入力してEnterで追加"
            />
          </div>

          <div className="space-y-1.5">
            <Label>チケット購入状況</Label>
            <RadioGroup
              value={form.ticketStatus}
              onValueChange={(v) => setForm((p) => ({ ...p, ticketStatus: v as TicketStatus }))}
              className="flex flex-wrap gap-x-6 gap-y-2"
            >
              {TICKET_STATUS_OPTIONS.map((opt) => (
                <div key={opt.value} className="flex items-center gap-2">
                  <RadioGroupItem value={opt.value} id={`status-${opt.value}`} />
                  <Label htmlFor={`status-${opt.value}`} className="font-normal">
                    {opt.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-1.5">
            <Label>連番者</Label>
            <TagInput
              value={form.companions}
              onChange={(companions) => setForm((p) => ({ ...p, companions }))}
              placeholder="入力してEnterで追加"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="memo">メモ（感想・座席番号など）</Label>
            <Textarea
              id="memo"
              rows={4}
              value={form.memo}
              onChange={(e) => setForm((p) => ({ ...p, memo: e.target.value }))}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              キャンセル
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {event ? "更新する" : "登録する"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
