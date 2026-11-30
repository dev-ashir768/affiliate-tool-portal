"use client";

import { useMemo, useState } from "react";
import {
  format,
  isValid,
  setHours,
  setMinutes,
  setSeconds,
  startOfDay,
} from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Props = {
  value?: Date;
  onChange: (next: Date | undefined) => void;
  className?: string;
  disabled?: boolean;
  /** Disable dates before this (inclusive lower bound). */
  minDate?: Date;
  placeholder?: string;
  id?: string;
  "aria-label"?: string;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function partsFromDate(d: Date) {
  const hours24 = d.getHours();
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const meridiem = hours24 >= 12 ? "PM" : "AM";
  return {
    hour12,
    minute: d.getMinutes(),
    meridiem: meridiem as "AM" | "PM",
  };
}

function applyTime(
  day: Date,
  hour12: number,
  minute: number,
  meridiem: "AM" | "PM",
) {
  let h = hour12 % 12;
  if (meridiem === "PM") h += 12;
  return setSeconds(setMinutes(setHours(day, h), minute), 0);
}

/**
 * shadcn-style datetime picker: Popover + Calendar + hour/minute/AM-PM selects.
 */
export function DateTimePicker({
  value,
  onChange,
  className,
  disabled,
  minDate,
  placeholder = "Pick date & time",
  id,
  "aria-label": ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);

  const time = useMemo(() => {
    if (value && isValid(value)) return partsFromDate(value);
    return { hour12: 12, minute: 0, meridiem: "PM" as const };
  }, [value]);

  const label =
    value && isValid(value)
      ? format(value, "MMM d, yyyy · h:mm a")
      : placeholder;

  function onSelectDay(day: Date | undefined) {
    if (!day) {
      onChange(undefined);
      return;
    }
    const base = startOfDay(day);
    const next = applyTime(base, time.hour12, time.minute, time.meridiem);
    onChange(next);
  }

  function onTimeChange(next: {
    hour12?: number;
    minute?: number;
    meridiem?: "AM" | "PM";
  }) {
    const day = value && isValid(value) ? value : new Date();
    onChange(
      applyTime(
        day,
        next.hour12 ?? time.hour12,
        next.minute ?? time.minute,
        next.meridiem ?? time.meridiem,
      ),
    );
  }

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        id={id}
        render={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className={cn(
              "w-full justify-start font-normal",
              !value && "text-muted-foreground",
              className,
            )}
            aria-label={ariaLabel}
          />
        }
      >
        <CalendarIcon className="text-muted-foreground" />
        <span className="truncate">{label}</span>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value && isValid(value) ? value : undefined}
          onSelect={onSelectDay}
          defaultMonth={value && isValid(value) ? value : new Date()}
          disabled={minDate ? { before: startOfDay(minDate) } : undefined}
        />
        <div className="flex items-center gap-2 border-t p-3">
          <Select
            value={String(time.hour12)}
            onValueChange={(v) =>
              onTimeChange({ hour12: Number(v) || 12 })
            }
          >
            <SelectTrigger className="w-[4.5rem]" aria-label="Hour">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {hours.map((h) => (
                <SelectItem key={h} value={String(h)}>
                  {pad2(h)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-muted-foreground">:</span>
          <Select
            value={String(time.minute)}
            onValueChange={(v) =>
              onTimeChange({ minute: Number(v) || 0 })
            }
          >
            <SelectTrigger className="w-[4.5rem]" aria-label="Minute">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {minutes.map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {pad2(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={time.meridiem}
            onValueChange={(v) =>
              onTimeChange({
                meridiem: v === "AM" || v === "PM" ? v : "PM",
              })
            }
          >
            <SelectTrigger className="w-[4.5rem]" aria-label="AM/PM">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AM">AM</SelectItem>
              <SelectItem value="PM">PM</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex justify-between gap-2 border-t p-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(undefined)}
          >
            Clear
          </Button>
          <Button type="button" size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
