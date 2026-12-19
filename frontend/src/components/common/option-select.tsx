"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export interface Option<T extends string = string> {
    value: T;
    label: string;
}

export function OptionSelect<T extends string>({
    value,
    onChange,
    options,
    label,
    id,
    size = "default",
    className,
    disabled,
}: {
    value: T;
    onChange: (value: T) => void;
    options: readonly Option<T>[];
    label?: string;
    id?: string;
    size?: "sm" | "default";
    className?: string;
    disabled?: boolean;
}) {
    return (
        <Select
            value={value}
            onValueChange={(v) => v !== null && onChange(v as T)}
            items={options.map((o) => ({ value: o.value as string, label: o.label }))}
            disabled={disabled}
        >
            <SelectTrigger id={id} size={size} className={cn("min-w-0", className)} aria-label={label}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent
                alignItemWithTrigger={false}
                align="start"
                className="max-h-80 w-auto min-w-(--anchor-width)"
            >
                {options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                        {o.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
