"use client";

import { Check, ChevronDown, Clock3, Pencil, RotateCcw, Send, ShieldAlert, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-auth";
import { useApproveScheduled, useCancelScheduled, useSendScheduledNow } from "@/hooks/use-automation";
import { useTeam } from "@/hooks/use-team";
import { errorMessage, type ScheduledEmail } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { displayName, plainText } from "@/lib/mail-format";
import { stripLegacySignature } from "@/lib/signature";
import { cn } from "@/lib/utils";
import { useCompose } from "../compose/compose-provider";
import { SafeHtml } from "../compose/safe-html";
import { ScheduledEditDialog } from "./scheduled-edit-dialog";

const STATUS_TEXT: Record<ScheduledEmail["status"], string> = {
    scheduled: "Scheduled",
    sending: "Sending",
    sent: "Sent",
    cancelled: "Stopped",
    failed: "Not sent",
    skipped: "Skipped",
};

export function ScheduledItem({ item, showThread = true }: { item: ScheduledEmail; showThread?: boolean }) {
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState(false);
    const [confirm, setConfirm] = useState<"cancel" | "send" | null>(null);
    const sendNow = useSendScheduledNow();
    const cancel = useCancelScheduled();
    const approve = useApproveScheduled();
    const compose = useCompose();
    const { data: me } = useMe();
    const { data: team } = useTeam();
    const pending = item.status === "scheduled";
    const canManage = me?.role === "admin" || me?.id === item.createdBy;
    const held = pending && Boolean(item.heldReason);
    const followUp = item.kind === "follow_up";
    const who = item.thread?.participants.map(displayName).join(", ") || item.to.join(", ");
    const body = stripLegacySignature(item.html);

    return (
        <article className={cn("rounded-lg border bg-card", held && "border-warning/60")}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-[var(--row-py)] text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
            >
                <span className="flex w-44 shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap max-sm:w-auto">
                    <Clock3 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    {whenLabel(pending ? item.sendAt : item.updatedAt)}
                </span>
                <span className="min-w-0 flex-1">
                    {showThread && (
                        <span className="block truncate text-sm">
                            {who}
                            <span className="text-muted-foreground"> · {item.thread?.subject ?? item.subject}</span>
                        </span>
                    )}
                    <span className="block truncate text-xs text-muted-foreground">
                        {item.statusReason || plainText(body) || "Empty"}
                    </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                    {held && (
                        <Badge variant="outline" className="border-warning/60 text-warning">
                            <ShieldAlert aria-hidden />
                            Check it
                        </Badge>
                    )}
                    {!pending && (
                        <Badge variant={item.status === "failed" ? "destructive" : "outline"}>
                            {STATUS_TEXT[item.status]}
                        </Badge>
                    )}
                    <Badge variant="secondary" className="max-md:hidden">
                        {followUp
                            ? `Follow-up ${item.step ?? ""}${item.totalSteps ? ` of ${item.totalSteps}` : ""}`
                            : "Send later"}
                    </Badge>
                    {item.aiGenerated && (
                        <Sparkles className="size-3.5 text-muted-foreground max-md:hidden" aria-label="Written by AI" />
                    )}
                    <ChevronDown className={cn("size-4 text-muted-foreground", open && "rotate-180")} aria-hidden />
                </span>
            </button>

            {held && (
                <Alert className="mx-3 mb-3 w-auto border-warning/50">
                    <ShieldAlert className="text-warning" aria-hidden />
                    <AlertTitle>It waits until someone checks it</AlertTitle>
                    <AlertDescription>{item.heldReason}</AlertDescription>
                </Alert>
            )}

            {open && (
                <div className="space-y-3 border-t px-4 py-3">
                    <dl className="grid grid-cols-[4.5rem_1fr] gap-y-0.5 text-xs">
                        <dt className="text-muted-foreground">To</dt>
                        <dd className="wrap-anywhere">{[...item.to, ...item.cc].join(", ")}</dd>
                        <dt className="text-muted-foreground">Subject</dt>
                        <dd>{item.subject}</dd>
                        {item.sequenceName && (
                            <>
                                <dt className="text-muted-foreground">Plan</dt>
                                <dd>{item.sequenceName}</dd>
                            </>
                        )}
                        <dt className="text-muted-foreground">From</dt>
                        <dd>{team?.find((m) => m.id === item.createdBy)?.name ?? "A teammate"}</dd>
                        {item.attachmentCount > 0 && (
                            <>
                                <dt className="text-muted-foreground">Files</dt>
                                <dd>
                                    {item.attachmentCount} attachment{item.attachmentCount === 1 ? "" : "s"}
                                </dd>
                            </>
                        )}
                    </dl>
                    <SafeHtml html={body} className="email-editor max-h-72 overflow-y-auto rounded-md border p-3" />
                    {item.threadId && showThread && (
                        <Link
                            href={`/inbox?f=all&t=${item.threadId}`}
                            className="inline-block text-sm text-info hover:underline"
                        >
                            Open conversation
                        </Link>
                    )}
                </div>
            )}

            {(open || held || item.status === "failed") && canManage && (pending || item.status === "failed") && (
                <div className="flex flex-wrap gap-2 border-t px-3 py-2">
                    {held && (
                        <Button
                            size="sm"
                            disabled={approve.isPending}
                            onClick={() =>
                                approve.mutate(item.id, {
                                    onSuccess: () => toast.success("Approved. It goes out on schedule."),
                                    onError: (e) => toast.error(errorMessage(e)),
                                })
                            }
                        >
                            <Check data-icon="inline-start" />
                            Looks right, send it on time
                        </Button>
                    )}
                    {pending && (
                        <>
                            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                                <Pencil data-icon="inline-start" />
                                Edit or reschedule
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                disabled={sendNow.isPending}
                                onClick={() => setConfirm("send")}
                            >
                                <Send data-icon="inline-start" />
                                Send now
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setConfirm("cancel")}>
                                <X data-icon="inline-start" />
                                {followUp ? "Stop follow-ups" : "Cancel"}
                            </Button>
                        </>
                    )}
                    {item.status === "failed" && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                compose.open({
                                    mode: item.mode,
                                    threadId: item.threadId ?? undefined,
                                    to: item.to,
                                    cc: item.cc,
                                    bcc: item.bcc,
                                    subject: item.subject,
                                    bodyHtml: body,
                                });
                                if (item.attachmentCount) toast.info("Add the attachments again before sending");
                            }}
                        >
                            <RotateCcw data-icon="inline-start" />
                            Open as a new email
                        </Button>
                    )}
                </div>
            )}

            {editing && <ScheduledEditDialog item={item} onClose={() => setEditing(false)} />}
            <AlertDialog open={confirm !== null} onOpenChange={(next) => !next && setConfirm(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {confirm === "send"
                                ? `Send this to ${who} now?`
                                : followUp
                                  ? "Stop follow-ups for this conversation?"
                                  : "Cancel this email?"}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {confirm === "send"
                                ? "It goes out straight away instead of at its scheduled time."
                                : followUp
                                  ? "This one and the rest of the plan won’t be sent."
                                  : "It won’t be sent."}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it scheduled</AlertDialogCancel>
                        <AlertDialogAction
                            variant={confirm === "send" ? "default" : "destructive"}
                            onClick={() => {
                                const sending = confirm === "send";
                                setConfirm(null);
                                (sending ? sendNow : cancel).mutate(item.id, {
                                    onSuccess: () =>
                                        void toast.success(
                                            sending ? "Sent" : followUp ? "Follow-ups stopped" : "Email cancelled",
                                        ),
                                    onError: (e: Error) => void toast.error(errorMessage(e)),
                                });
                            }}
                        >
                            {confirm === "send" ? "Send now" : followUp ? "Stop follow-ups" : "Cancel email"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </article>
    );
}
