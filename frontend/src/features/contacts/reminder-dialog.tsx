"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { usePreferences } from "@/hooks/use-preferences";
import { useCreateReminder } from "@/hooks/use-reminders";
import { errorMessage } from "@/lib/api";
import { fromLocalInput, snoozeOptions, toLocalInput, whenLabel } from "@/lib/datetime";

export function ReminderDialog({
    contactId,
    threadId,
    trigger,
    children,
}: {
    contactId?: string;
    threadId?: string;
    trigger: React.ReactElement<Record<string, unknown>>;
    children: React.ReactNode;
}) {
    const create = useCreateReminder();
    const { scheduleHour } = usePreferences();
    const [open, setOpen] = useState(false);
    const [title, setTitle] = useState("");
    const [dueAt, setDueAt] = useState("");
    const [choices, setChoices] = useState<{ label: string; at: Date }[]>([]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        create.mutate(
            { title: title.trim(), dueAt: fromLocalInput(dueAt), contactId, threadId },
            {
                onSuccess: (r) => {
                    toast.success(`Reminder set for ${whenLabel(r.dueAt)}`);
                    setOpen(false);
                },
                onError: (err) => toast.error(errorMessage(err)),
            },
        );
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    const options = snoozeOptions(scheduleHour);
                    setChoices(options);
                    setDueAt(toLocalInput(options[1]!.at));
                    setTitle("");
                }
                setOpen(next);
            }}
        >
            <DialogTrigger render={trigger}>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>Set a reminder</DialogTitle>
                        <DialogDescription>Only you are reminded. Find it under the bell.</DialogDescription>
                    </DialogHeader>
                    <Field>
                        <FieldLabel htmlFor="reminder-title">What to do</FieldLabel>
                        <Input
                            id="reminder-title"
                            value={title}
                            maxLength={200}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Call about the demo"
                            autoFocus
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="reminder-at">When</FieldLabel>
                        <Input
                            id="reminder-at"
                            type="datetime-local"
                            value={dueAt}
                            onChange={(e) => setDueAt(e.target.value)}
                        />
                        <div className="flex flex-wrap gap-1.5">
                            {choices.map((c) => (
                                <Button
                                    key={c.label}
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    onClick={() => setDueAt(toLocalInput(c.at))}
                                >
                                    {c.label}
                                </Button>
                            ))}
                        </div>
                    </Field>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                        <Button type="submit" disabled={!title.trim() || !dueAt || create.isPending}>
                            {create.isPending && <Spinner data-icon="inline-start" />}
                            Set reminder
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
