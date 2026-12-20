"use client";

import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePreferences } from "@/hooks/use-preferences";
import { toLocalInput } from "@/lib/datetime";
import { formatCalendarDay } from "@/lib/format";
import { cn } from "@/lib/utils";

const toDate = (day: string) => new Date(`${day}T00:00:00`);
const toDay = (date: Date) => toLocalInput(date).slice(0, 10);

export function DatePicker({
    id,
    label,
    value,
    onChange,
    min,
    max,
    clearable = false,
    placeholder = "Any day",
    invalid,
    className,
}: {
    id?: string;
    label: string;
    value: string;
    onChange: (day: string) => void;
    min?: string;
    max?: string;
    clearable?: boolean;
    placeholder?: string;
    invalid?: boolean;
    className?: string;
}) {
    const [open, setOpen] = useState(false);
    const { dateFormat } = usePreferences();
    const selected = value ? toDate(value) : undefined;
    const text = value ? formatCalendarDay(value) : placeholder;
    const pick = (day: string) => {
        onChange(day);
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        className={cn(
                            "w-full min-w-0 justify-start px-2.5 font-normal",
                            !value && "text-muted-foreground",
                            className,
                        )}
                        aria-label={`${label}: ${text}`}
                        aria-invalid={invalid}
                    />
                }
            >
                <CalendarIcon className="text-muted-foreground" aria-hidden />
                <span className="truncate">{text}</span>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto gap-0 p-0">
                <Calendar
                    mode="single"
                    autoFocus
                    selected={selected}
                    defaultMonth={selected ?? (max ? toDate(max) : undefined)}
                    weekStartsOn={dateFormat === "mdy" ? 0 : 1}
                    disabled={[...(min ? [{ before: toDate(min) }] : []), ...(max ? [{ after: toDate(max) }] : [])]}
                    onSelect={(date) => pick(date ? toDay(date) : clearable ? "" : value)}
                />
                {clearable && value && (
                    <div className="border-t p-1.5">
                        <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => pick("")}>
                            Clear date
                        </Button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}

export function DateTimePicker({
    id,
    label,
    value,
    onChange,
    invalid,
}: {
    id?: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    invalid?: boolean;
}) {
    const [day = "", time = ""] = value.split("T");
    return (
        <div className="flex gap-2">
            <DatePicker
                id={id}
                label={label}
                value={day}
                onChange={(next) => onChange(`${next}T${time}`)}
                min={toDay(new Date())}
                placeholder="Pick a day"
                invalid={invalid}
                className="w-auto flex-1"
            />
            <Input
                type="time"
                className="w-28 shrink-0 appearance-none [&::-webkit-calendar-picker-indicator]:hidden"
                value={time}
                onChange={(e) => e.target.value && onChange(`${day}T${e.target.value}`)}
                aria-label={`${label}: time`}
                aria-invalid={invalid}
            />
        </div>
    );
}
