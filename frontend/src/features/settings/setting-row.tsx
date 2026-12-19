"use client";

import { useId } from "react";
import { OptionSelect, type Option } from "@/components/common/option-select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export function SettingsSection({
    title,
    description,
    actions,
    children,
}: {
    title: string;
    description?: string;
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="font-heading text-lg font-semibold">{title}</h2>
                    {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
                </div>
                {actions}
            </div>
            {children}
        </section>
    );
}

export function SettingsGroup({
    title,
    description,
    children,
    footer,
    className,
}: {
    title?: string;
    description?: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn("overflow-hidden rounded-lg border bg-card", className)}>
            {title && (
                <div className="border-b px-4 py-2.5">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
            )}
            <div className="divide-y">{children}</div>
            {footer && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/40 px-4 py-2.5">
                    {footer}
                </div>
            )}
        </div>
    );
}

export function SettingRow({
    label,
    description,
    htmlFor,
    children,
}: {
    label: string;
    description?: React.ReactNode;
    htmlFor?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2.5">
            <div className="min-w-0 flex-1 basis-60">
                <label htmlFor={htmlFor} className="text-sm font-medium">
                    {label}
                </label>
                {description && <p className="text-xs text-muted-foreground">{description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">{children}</div>
        </div>
    );
}

export function SwitchRow({
    label,
    description,
    checked,
    onChange,
    disabled,
}: {
    label: string;
    description?: string;
    checked: boolean;
    onChange: (value: boolean) => void;
    disabled?: boolean;
}) {
    const id = useId();
    return (
        <SettingRow label={label} description={description} htmlFor={id}>
            <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
        </SettingRow>
    );
}

export function SelectRow<T extends string>({
    label,
    description,
    value,
    options,
    onChange,
    disabled,
}: {
    label: string;
    description?: string;
    value: T;
    options: readonly Option<T>[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    const id = useId();
    return (
        <SettingRow label={label} description={description} htmlFor={id}>
            <OptionSelect
                id={id}
                value={value}
                options={options}
                onChange={onChange}
                disabled={disabled}
                className="w-52"
            />
        </SettingRow>
    );
}
