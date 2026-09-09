"use client";

import * as React from "react";
import type { Event, EventStatus, TicketStatus } from "@prisma/client";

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
import { AutocompleteInput } from "@/components/ui/autocomplete-input";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CollapsibleSection } from "@/components/ui/collapsible-section";
import { CompanionListField } from "@/components/events/companion-list-field";
import { LinkListField } from "@/components/events/link-list-field";
import { parseLinks, type LinkItem } from "@/lib/links";
import { EVENT_STATUS_OPTIONS, TICKET_STATUS_OPTIONS } from "@/lib/constants";
import { isValidTime, defaultEndTime, isOvernight } from "@/lib/time";
import {
  formatYen,
  parseCompanions,
  perPersonAmount,
  selfAmount,
  syncCompanionsToTicketCount,
  type Companion,
} from "@/lib/format";
import { createEvent, updateEvent, listVenueSuggestions } from "@/app/actions/events";
import { useToast } from "@/components/ui/toast-provider";
import { Loader2, Minus, Plus } from "lucide-react";

// Companion rows are auto-generated from ticketCount, so the array can never
// exceed the companionSchema.max(50) limit as long as ticketCount stays
// within this bound (50 companions + the ticket holder).
const MAX_TICKET_COUNT = 51;

// Sentinel for the "開催状況" radio group's unset state (DB value: null).
const EVENT_STATUS_NONE = "NONE" as const;
type EventStatusFormValue = EventStatus | typeof EVENT_STATUS_NONE;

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
  ticketStatus: TicketStatus;
  eventStatus: EventStatusFormValue;
  totalAmount: string;
  ticketCount: string;
  companions: Companion[];
  links: LinkItem[];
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
    ticketStatus: "NOT_PURCHASED",
    eventStatus: EVENT_STATUS_NONE,
    totalAmount: "",
    ticketCount: "",
    companions: [],
    links: [],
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
    ticketStatus: event.ticketStatus,
    eventStatus: event.eventStatus ?? EVENT_STATUS_NONE,
    totalAmount: event.totalAmount != null ? String(event.totalAmount) : "",
    ticketCount: event.ticketCount != null ? String(event.ticketCount) : "",
    companions: parseCompanions(event.companions),
    links: parseLinks(event.links),
    memo: event.memo ?? "",
  };
}

export function EventFormDialog({ open, onOpenChange, event, onSaved }: EventFormDialogProps) {
  const { toast } = useToast();
  const [form, setForm] = React.useState<FormState>(() => (event ? fromEvent(event) : emptyForm()));
  const [venueSuggestions, setVenueSuggestions] = React.useState<string[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  // Tracks whether the overnight checkbox was set by the user directly,
  // so auto-derivation from start/end times doesn't clobber their choice.
  const overnightTouchedRef = React.useRef(false);
  // Tracks whether the end time is still "auto" (empty, or last set by our
  // own 2-hours-after-start default) vs. set by the user directly. Keeping
  // this separate from `form.endTime` itself matters because a <input
  // type="time"> fires onChange on every keystroke, including intermediate
  // states like "17:03" while the user is still typing "17:30" — if we only
  // checked "is endTime currently empty", that first auto-filled value would
  // block every later re-fill for the rest of the keystrokes.
  const endTimeAutoRef = React.useRef(true);

  React.useEffect(() => {
    if (open) {
      const loadedForm = event ? fromEvent(event) : emptyForm();
      const nextForm: FormState = {
        ...loadedForm,
        // Self-heals any pre-existing data where companions.length doesn't
        // match ticketCount - 1 (e.g. events saved before this UI required
        // them to stay in sync).
        companions: syncCompanionsToTicketCount(
          loadedForm.companions,
          loadedForm.ticketCount === "" ? null : Number(loadedForm.ticketCount)
        ),
      };
      setForm(nextForm);
      setDetailsOpen(
        Boolean(
          nextForm.totalAmount ||
            nextForm.ticketCount ||
            nextForm.companions.length ||
            nextForm.links.length ||
            nextForm.memo
        )
      );
      setErrors({});
      overnightTouchedRef.current = false;
      endTimeAutoRef.current = !event?.endTime;
      listVenueSuggestions().then(setVenueSuggestions);
    }
  }, [open, event]);

  function handleStartTimeChange(next: string) {
    setForm((prev) => {
      const shouldAutofillEnd = isValidTime(next) && endTimeAutoRef.current;
      const nextEnd = shouldAutofillEnd ? defaultEndTime(next) : prev.endTime;
      const nextOvernight =
        !overnightTouchedRef.current && isValidTime(next) && isValidTime(nextEnd)
          ? isOvernight(next, nextEnd)
          : prev.isOvernightEnd;
      return { ...prev, startTime: next, endTime: nextEnd, isOvernightEnd: nextOvernight };
    });
  }

  function handleEndTimeChange(next: string) {
    endTimeAutoRef.current = false;
    setForm((prev) => {
      const nextOvernight =
        !overnightTouchedRef.current && isValidTime(prev.startTime) && isValidTime(next)
          ? isOvernight(prev.startTime, next)
          : prev.isOvernightEnd;
      return { ...prev, endTime: next, isOvernightEnd: nextOvernight };
    });
  }

  function setTicketCount(prev: FormState, nextTicketCount: string): FormState {
    const ticketCountNum = nextTicketCount === "" ? null : Number(nextTicketCount);
    return {
      ...prev,
      ticketCount: nextTicketCount,
      companions: syncCompanionsToTicketCount(prev.companions, ticketCountNum),
    };
  }

  function handleTotalAmountChange(next: string) {
    setForm((prev) => {
      const withAmount = { ...prev, totalAmount: next };
      if (next !== "" && prev.ticketCount === "") {
        return setTicketCount(withAmount, "1");
      }
      return withAmount;
    });
  }

  function incrementTicketCount() {
    setForm((prev) => {
      const current = prev.ticketCount === "" ? 0 : Number(prev.ticketCount);
      if (current >= MAX_TICKET_COUNT) return prev;
      return setTicketCount(prev, String(current + 1));
    });
  }

  function decrementTicketCount() {
    setForm((prev) => {
      const current = prev.ticketCount === "" ? 0 : Number(prev.ticketCount);
      // Amount入力済みの場合、枚数をnullにはできないため1を下限にする。
      const min = prev.totalAmount !== "" ? 1 : 0;
      if (current <= min) return prev;
      return setTicketCount(prev, current <= 1 ? "" : String(current - 1));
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
      ticketStatus: form.ticketStatus,
      eventStatus: form.eventStatus === EVENT_STATUS_NONE ? null : form.eventStatus,
      totalAmount: form.totalAmount === "" ? null : Number(form.totalAmount),
      ticketCount: form.ticketCount === "" ? null : Number(form.ticketCount),
      companions: form.companions,
      links: form.links,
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

  const totalAmountNum = form.totalAmount ? Number(form.totalAmount) : null;
  const ticketCountNum = form.ticketCount ? Number(form.ticketCount) : null;
  // "割り勘" is the naive even split of the whole total, shown alongside
  // "自己負担額" (what self actually pays once companion overrides are
  // subtracted) so the user can see how much a correction saves/costs them.
  const perPerson = perPersonAmount(totalAmountNum, ticketCountNum);
  const selfShare = selfAmount(totalAmountNum, ticketCountNum, form.companions);
  // ticketCount 1 (or unset) means no companions exist at all, so there's
  // nothing to split or list.
  const hasCompanions = form.companions.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        fullscreenOnMobile
        className="sm:max-w-xl"
        onOpenAutoFocus={(e) => {
          // Editing an existing record is often just to view its details
          // (e.g. on mobile), so don't pop the keyboard open on the title
          // field the way we do for a brand-new entry.
          if (event) e.preventDefault();
        }}
      >
        <DialogHeader className="shrink-0 border-b px-4 py-3 pr-10 sm:border-0 sm:px-0 sm:py-0 sm:pr-0">
          <DialogTitle>{event ? "ライブ記録を編集" : "ライブ記録を登録"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden sm:contents">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:overflow-visible sm:p-0">
          <div className="space-y-1.5">
            <Label htmlFor="title">
              タイトル<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
            </Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="タイトルを入力"
            />
            {errors.title && <p className="text-xs text-red-600 dark:text-red-400">{errors.title}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                <Label className="w-14 shrink-0 sm:w-auto">
                  開催日<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
                </Label>
                <DatePicker value={form.eventDate} onChange={(d) => setForm((p) => ({ ...p, eventDate: d }))} />
              </div>
              {errors.eventDate && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.eventDate}</p>
              )}
            </div>
            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <Label htmlFor="openTime" className="w-14 shrink-0 sm:w-auto">開場</Label>
              <Input
                id="openTime"
                type="time"
                // iOS Safari renders type="time" with native menulist chrome
                // (taller, no rounded border) unless appearance is reset —
                // see 344503b for the same fix on the date field.
                className="appearance-none"
                value={form.openTime}
                onChange={(e) => setForm((p) => ({ ...p, openTime: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <Label htmlFor="startTime" className="w-14 shrink-0 sm:w-auto">開演</Label>
              <Input
                id="startTime"
                type="time"
                className="appearance-none"
                value={form.startTime}
                onChange={(e) => handleStartTimeChange(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <Label htmlFor="endTime" className="w-14 shrink-0 sm:w-auto">終演</Label>
              <Input
                id="endTime"
                type="time"
                className="appearance-none"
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
              終演は翌日 (日付跨ぎ)
            </Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="venue">
              会場<span className="text-red-600 dark:text-red-400 ml-0.5">*</span>
            </Label>
            <AutocompleteInput
              value={form.venue}
              onChange={(v) => setForm((p) => ({ ...p, venue: v }))}
              suggestions={venueSuggestions}
              placeholder="会場を入力"
            />
            {errors.venue && <p className="text-xs text-red-600 dark:text-red-400">{errors.venue}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>チケット状況</Label>
            <RadioGroup
              value={form.ticketStatus}
              onValueChange={(v) =>
                setForm((p) => ({
                  ...p,
                  ticketStatus: v as TicketStatus,
                  // 「不参加」はチケット状況が購入済みの場合のみ有効なため、
                  // 購入済み以外に変わったら選択を自動的にクリアする。
                  eventStatus:
                    v !== "PURCHASED" && p.eventStatus === "NOT_ATTENDED"
                      ? EVENT_STATUS_NONE
                      : p.eventStatus,
                }))
              }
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
            <Label>開催状況</Label>
            <RadioGroup
              value={form.eventStatus}
              onValueChange={(v) => setForm((p) => ({ ...p, eventStatus: v as EventStatusFormValue }))}
              className="flex flex-wrap gap-x-6 gap-y-2"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value={EVENT_STATUS_NONE} id="event-status-none" />
                <Label htmlFor="event-status-none" className="font-normal">
                  開催
                </Label>
              </div>
              {EVENT_STATUS_OPTIONS.map((opt) => {
                const disabled = opt.value === "NOT_ATTENDED" && form.ticketStatus !== "PURCHASED";
                return (
                  <div key={opt.value} className="flex items-center gap-2">
                    <RadioGroupItem value={opt.value} id={`event-status-${opt.value}`} disabled={disabled} />
                    <Label
                      htmlFor={`event-status-${opt.value}`}
                      className={`font-normal ${disabled ? "text-muted-foreground/50" : ""}`}
                    >
                      {opt.label}
                    </Label>
                  </div>
                );
              })}
            </RadioGroup>
            {errors.eventStatus && <p className="text-xs text-red-600 dark:text-red-400">{errors.eventStatus}</p>}
          </div>

          <CollapsibleSection title="詳細情報" open={detailsOpen} onOpenChange={setDetailsOpen}>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="totalAmount">合計金額</Label>
                <Input
                  id="totalAmount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={form.totalAmount}
                  onChange={(e) => handleTotalAmountChange(e.target.value)}
                />
                {errors.totalAmount && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.totalAmount}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label id="ticketCount-label">チケット枚数</Label>
                <div className="flex items-center gap-1.5" role="group" aria-labelledby="ticketCount-label">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={decrementTicketCount}
                    disabled={
                      form.ticketCount === "" ||
                      (form.totalAmount !== "" && Number(form.ticketCount) <= 1)
                    }
                    aria-label="チケット枚数を減らす"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <div className="flex h-9 flex-1 items-center justify-center rounded-md border border-input text-sm tabular-nums">
                    {form.ticketCount || "―"}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    onClick={incrementTicketCount}
                    disabled={Number(form.ticketCount || 0) >= MAX_TICKET_COUNT}
                    aria-label="チケット枚数を増やす"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {errors.ticketCount && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errors.ticketCount}</p>
                )}
              </div>
            </div>
            {hasCompanions && perPerson != null && selfShare != null && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>自己負担額 {formatYen(selfShare)}</span>
                <span>割り勘 {formatYen(perPerson)}</span>
              </div>
            )}

            {hasCompanions && (
              <CompanionListField
                value={form.companions}
                onChange={(v) => setForm((p) => ({ ...p, companions: v }))}
                totalAmount={totalAmountNum}
                ticketCount={ticketCountNum}
              />
            )}

            <div className="space-y-1.5">
              <LinkListField value={form.links} onChange={(v) => setForm((p) => ({ ...p, links: v }))} />
              {errors.links && <p className="text-xs text-red-600 dark:text-red-400">{errors.links}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="memo">メモ</Label>
              <Textarea
                id="memo"
                rows={4}
                value={form.memo}
                onChange={(e) => setForm((p) => ({ ...p, memo: e.target.value }))}
              />
            </div>
          </CollapsibleSection>
        </div>

          <DialogFooter className="shrink-0 border-t px-4 py-3 sm:border-0 sm:px-0 sm:py-0">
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
