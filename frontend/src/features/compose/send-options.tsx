"use client";

import { CalendarClock, ChevronDown, LayoutTemplate, PenLine, Repeat2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DateTimePicker } from "@/components/common/date-picker";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { usePreferences } from "@/hooks/use-preferences";
import type { EmailFormat, Sequence, Signature } from "@/lib/api";
import { fromLocalInput, nextWorkingSlot, toLocalInput, whenLabel } from "@/lib/datetime";

const NONE = "none";

export const planTiming = (plan: Sequence) => {
    let day = 0;
    const days = plan.steps.map((s) => (day += s.delayDays));
    return `${plan.steps.length} follow-up${plan.steps.length === 1 ? "" : "s"}, on day ${days.join(", ")}`;
};

function OptionMenu({
    icon: Icon,
    title,
    current,
    value,
    onChange,
    items,
    footer,
}: {
    icon: React.ElementType;
    title: string;
    current: string;
    value: string;
    onChange: (value: string) => void;
    items: { value: string; label: string; hint?: string }[];
    footer?: React.ReactNode;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="max-w-52 font-normal text-muted-foreground"
                        aria-label={`${title}: ${current}`}
                    />
                }
            >
                <Icon data-icon="inline-start" />
                <span className="truncate">{current}</span>
                <ChevronDown aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-72">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>{title}</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
                    {items.map((i) => (
                        <DropdownMenuRadioItem key={i.value} value={i.value}>
                            <span className="min-w-0">
                                <span className="block truncate">{i.label}</span>
                                {i.hint && (
                                    <span className="block text-xs whitespace-normal text-muted-foreground">
                                        {i.hint}
                                    </span>
                                )}
                            </span>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
                {footer && (
                    <>
                        <DropdownMenuSeparator />
                        {footer}
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function FollowUpMenu({
    planId,
    onChange,
    plans,
}: {
    planId: string | null;
    onChange: (planId: string | null) => void;
    plans: Sequence[];
}) {
    if (plans.length === 0) return null;
    const plan = plans.find((p) => p.id === planId);
    return (
        <OptionMenu
            icon={Repeat2}
            title="If they don’t reply"
            current={plan ? `Follow up: ${plan.name}` : "No follow-up"}
            value={plan?.id ?? NONE}
            onChange={(v) => onChange(v === NONE ? null : v)}
            items={[
                { value: NONE, label: "Don’t follow up" },
                ...plans.map((p) => ({
                    value: p.id,
                    label: p.name,
                    hint: `${planTiming(p)}. Stops when they reply.`,
                })),
            ]}
        />
    );
}

export function FormatMenu({ format, onChange }: { format: EmailFormat; onChange: (format: EmailFormat) => void }) {
    return (
        <OptionMenu
            icon={LayoutTemplate}
            title="Layout"
            current={format === "branded" ? "Branded" : "Simple"}
            value={format}
            onChange={(v) => onChange(v as EmailFormat)}
            items={[
                {
                    value: "simple",
                    label: "Simple",
                    hint: "Looks like an ordinary email. Best for replies and one-to-one notes.",
                },
                { value: "branded", label: "Branded", hint: "Logo, brand colour and company footer." },
            ]}
        />
    );
}

export function SignatureMenu({
    signatures,
    value,
    onChange,
}: {
    signatures: Signature[];
    value: string | null;
    onChange: (id: string | null) => void;
}) {
    const current = signatures.find((s) => s.id === value);
    return (
        <OptionMenu
            icon={PenLine}
            title="Signature"
            current={current ? current.name : "No signature"}
            value={current?.id ?? NONE}
            onChange={(v) => onChange(v === NONE ? null : v)}
            items={[{ value: NONE, label: "No signature" }, ...signatures.map((s) => ({ value: s.id, label: s.name }))]}
            footer={
                <DropdownMenuItem render={<Link href="/settings?s=signatures" />}>
                    {signatures.length ? "Manage signatures" : "Create a signature"}
                </DropdownMenuItem>
            }
        />
    );
}

export function ScheduleMenu({ onPick, disabled }: { onPick: (sendAt: string) => void; disabled?: boolean }) {
    const { scheduleHour } = usePreferences();
    const [custom, setCustom] = useState(false);
    const [value, setValue] = useState("");
    const [error, setError] = useState("");
    const [choices, setChoices] = useState<Date[]>([]);

    const prepare = () => {
        const next = nextWorkingSlot(scheduleHour);
        const monday = nextWorkingSlot(scheduleHour, true);
        setChoices(monday.toDateString() === next.toDateString() ? [next] : [next, monday]);
        setValue(toLocalInput(next));
        setError("");
    };

    return (
        <>
            <DropdownMenu onOpenChange={(open) => open && prepare()}>
                <Tip label="Send later">
                    <DropdownMenuTrigger
                        render={
                            <Button
                                type="button"
                                size="icon"
                                className="w-6 rounded-l-none border-l border-l-primary-foreground/25"
                                disabled={disabled}
                                aria-label="Send later"
                            />
                        }
                    >
                        <ChevronDown aria-hidden />
                    </DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent side="top" align="start" className="min-w-56">
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Send later</DropdownMenuLabel>
                        {choices.map((at) => (
                            <DropdownMenuItem key={at.toISOString()} onClick={() => onPick(at.toISOString())}>
                                <CalendarClock aria-hidden />
                                {whenLabel(at)}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuItem onClick={() => setCustom(true)}>
                            <CalendarClock aria-hidden />
                            Pick date and time…
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={custom} onOpenChange={setCustom}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Send later</DialogTitle>
                        <DialogDescription>
                            The server sends it at this time, even if this computer is off. You can change or cancel it
                            from Follow-ups.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="schedule-at">Date and time</FieldLabel>
                        <DateTimePicker
                            id="schedule-at"
                            label="Date and time"
                            value={value}
                            onChange={(next) => {
                                setValue(next);
                                setError("");
                            }}
                            invalid={Boolean(error)}
                        />
                        <FieldDescription>
                            In this computer’s time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
                        </FieldDescription>
                        {error && <FieldError>{error}</FieldError>}
                    </Field>
                    <DialogFooter>
                        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                        <Button
                            disabled={!value}
                            onClick={() => {
                                if (new Date(value).getTime() < Date.now() + 90_000) {
                                    setError("Pick a time at least two minutes from now.");
                                    return;
                                }
                                setCustom(false);
                                onPick(fromLocalInput(value));
                            }}
                        >
                            Schedule
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
