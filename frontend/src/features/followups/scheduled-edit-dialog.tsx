"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DateTimePicker } from "@/components/common/date-picker";
import { FlatCard } from "@/components/common/flat-card";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAiStatus } from "@/hooks/use-ai";
import { useEditScheduled, useRegenerateScheduled } from "@/hooks/use-automation";
import { errorMessage, type ScheduledEmail } from "@/lib/api";
import { fromLocalInput, toLocalInput } from "@/lib/datetime";
import { isEmail } from "@/lib/mail-format";
import { AiWarnings } from "../compose/ai-assist";
import { RecipientInput } from "../compose/recipient-input";
import { RichEditor } from "../compose/rich-editor";

export function ScheduledEditDialog({ item, onClose }: { item: ScheduledEmail; onClose: () => void }) {
    const edit = useEditScheduled();
    const regenerate = useRegenerateScheduled();
    const { data: ai } = useAiStatus();
    const initialAt = toLocalInput(item.sendAt);
    const [version, setVersion] = useState(0);
    const [html, setHtml] = useState(item.html);
    const [savedHtml, setSavedHtml] = useState(item.html);
    const [subject, setSubject] = useState(item.subject);
    const [to, setTo] = useState(item.to);
    const [sendAt, setSendAt] = useState(initialAt);
    const [warnings, setWarnings] = useState<string[]>([]);
    const [error, setError] = useState("");

    const save = () => {
        if (sendAt !== initialAt && new Date(sendAt).getTime() < Date.now()) {
            setError("Pick a time in the future.");
            return;
        }
        if (to.length === 0 || to.some((e) => !isEmail(e))) {
            toast.error("Check the recipients");
            return;
        }
        edit.mutate(
            {
                id: item.id,
                subject,
                to,
                ...(html !== savedHtml ? { html } : {}),
                ...(sendAt !== initialAt ? { sendAt: fromLocalInput(sendAt) } : {}),
            },
            {
                onSuccess: () => {
                    toast.success("Changes saved");
                    onClose();
                },
                onError: (e) => toast.error(errorMessage(e)),
            },
        );
    };

    const rewrite = () =>
        regenerate.mutate(item.id, {
            onSuccess: (r) => {
                setHtml(r.html);
                setSavedHtml(r.html);
                setWarnings(r.warnings);
                setVersion((v) => v + 1);
            },
            onError: (e) => toast.error(errorMessage(e)),
        });

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {item.kind === "follow_up"
                            ? `Follow-up ${item.step ?? ""}${item.totalSteps ? ` of ${item.totalSteps}` : ""}`
                            : "Scheduled email"}
                    </DialogTitle>
                    <DialogDescription>{item.thread?.subject ?? item.subject}</DialogDescription>
                </DialogHeader>
                <FlatCard className="shrink-0 bg-transparent">
                    <RecipientInput label="To" value={to} onChange={setTo} />
                    <Input
                        className="rounded-none border-0 border-b bg-transparent! px-3 shadow-none focus-visible:border-border focus-visible:ring-0"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        aria-label="Subject"
                        placeholder="Subject"
                    />
                    <RichEditor key={version} className="max-h-[45svh]" initialHtml={html} onChange={setHtml} />
                </FlatCard>
                <AiWarnings warnings={warnings} />
                {item.attachmentCount > 0 && (
                    <p className="text-xs text-muted-foreground">
                        The {item.attachmentCount} attached file{item.attachmentCount === 1 ? " stays" : "s stay"} with
                        this email.
                    </p>
                )}
                <DialogFooter className="items-end sm:justify-between">
                    <Field className="w-auto" data-invalid={Boolean(error)}>
                        <FieldLabel htmlFor="send-at">Send at</FieldLabel>
                        <DateTimePicker
                            id="send-at"
                            label="Send at"
                            value={sendAt}
                            invalid={Boolean(error)}
                            onChange={(next) => {
                                setSendAt(next);
                                setError("");
                            }}
                        />
                        {error && <FieldError>{error}</FieldError>}
                    </Field>
                    <div className="flex flex-wrap gap-2">
                        {item.kind === "follow_up" && ai?.enabled && (
                            <Button variant="ghost" onClick={rewrite} disabled={regenerate.isPending}>
                                {regenerate.isPending ? (
                                    <Spinner data-icon="inline-start" />
                                ) : (
                                    <Sparkles data-icon="inline-start" />
                                )}
                                Write it again
                            </Button>
                        )}
                        <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
                        <Button onClick={save} disabled={edit.isPending || !sendAt || !subject.trim()}>
                            {edit.isPending && <Spinner data-icon="inline-start" />}
                            Save changes
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
