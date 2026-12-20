"use client";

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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { usePreferences } from "@/hooks/use-preferences";
import { fromLocalInput, snoozeOptions, toLocalInput, whenLabel } from "@/lib/datetime";

export function SnoozeMenu({
    trigger,
    children,
    onPick,
    snoozed = false,
}: {
    trigger: React.ReactElement<Record<string, unknown>>;
    children: React.ReactNode;
    onPick: (until: string | null) => void;
    snoozed?: boolean;
}) {
    const { scheduleHour } = usePreferences();
    const [choices, setChoices] = useState<{ label: string; at: Date }[]>([]);
    const [custom, setCustom] = useState(false);
    const [value, setValue] = useState("");
    const past = Boolean(value) && new Date(value).getTime() <= Date.parse(new Date().toISOString());

    return (
        <>
            <DropdownMenu onOpenChange={(open) => open && setChoices(snoozeOptions(scheduleHour))}>
                <Tip label="Snooze">
                    <DropdownMenuTrigger render={trigger}>{children}</DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent align="end" className="min-w-60">
                    <DropdownMenuGroup>
                        <DropdownMenuLabel>Hide until</DropdownMenuLabel>
                        {choices.map((c) => (
                            <DropdownMenuItem key={c.label} onClick={() => onPick(c.at.toISOString())}>
                                {c.label}
                                <span className="ml-auto pl-4 text-xs text-muted-foreground">{whenLabel(c.at)}</span>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        onClick={() => {
                            setValue(toLocalInput(snoozeOptions(scheduleHour)[1]!.at));
                            setCustom(true);
                        }}
                    >
                        Pick date and time…
                    </DropdownMenuItem>
                    {snoozed && <DropdownMenuItem onClick={() => onPick(null)}>Bring back now</DropdownMenuItem>}
                </DropdownMenuContent>
            </DropdownMenu>
            <Dialog open={custom} onOpenChange={setCustom}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Snooze until</DialogTitle>
                        <DialogDescription>
                            It leaves the inbox until then, or comes back sooner if they reply.
                        </DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="snooze-at">Date and time</FieldLabel>
                        <DateTimePicker
                            id="snooze-at"
                            label="Date and time"
                            value={value}
                            onChange={setValue}
                            invalid={past}
                        />
                        {past && <FieldError>Pick a time in the future.</FieldError>}
                    </Field>
                    <DialogFooter>
                        <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                        <Button
                            disabled={!value || past}
                            onClick={() => {
                                setCustom(false);
                                onPick(fromLocalInput(value));
                            }}
                        >
                            Snooze
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
