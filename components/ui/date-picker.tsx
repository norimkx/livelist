"use client";

import * as React from "react";
import { format } from "date-fns";
import { ja } from "date-fns/locale";
import { ja as dayPickerJa } from "react-day-picker/locale";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/components/events/use-is-mobile";

type DatePickerProps = {
  value?: Date;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
};

export function DatePicker({ value, onChange, placeholder = "日付を選択" }: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Input
        type="date"
        // iOS Safari renders type="date" with its native "menulist" chrome
        // (no rounded border, full-bleed width) unless appearance is reset,
        // ignoring the app's Input styling entirely — appearance-none makes
        // it respect the normal border/radius/padding like other fields.
        className="max-w-full appearance-none"
        value={value ? format(value, "yyyy-MM-dd") : ""}
        onChange={(e) => {
          const raw = e.target.value;
          if (!raw) {
            onChange(undefined);
            return;
          }
          const [y, m, d] = raw.split("-").map(Number);
          onChange(new Date(y, m - 1, d));
        }}
      />
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal",
            !value && "text-muted-foreground"
          )}
        >
          <CalendarIcon />
          {value ? format(value, "yyyy年M月d日(E)", { locale: ja }) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={value}
          onSelect={(date) => {
            onChange(date);
            setOpen(false);
          }}
          // DayPicker's own ja locale: date-fns ja plus Japanese aria-labels.
          locale={dayPickerJa}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
