"use client";

import { useQuery } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { ALargeSmall, CloudAlert, ExternalLink, Eye, Paperclip, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/common/icon-button";
import { Tip } from "@/components/common/tip";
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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/hooks/use-auth";
import { useAutomationSettings, useSequences } from "@/hooks/use-automation";
import { threadQuery, useSendEmail } from "@/hooks/use-mail";
import { usePreferences } from "@/hooks/use-preferences";
import { useWorkspace } from "@/hooks/use-workspace";
import { errorMessage, type DraftAttachment, type EmailFormat, type SendInput } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { useDevice } from "@/lib/device-store";
import { displayName, isEmail, plainText } from "@/lib/mail-format";
import { stripLegacySignature } from "@/lib/signature";
import { cn } from "@/lib/utils";
import { AiAssist, AiWarnings } from "./ai-assist";
import { AttachmentTray } from "./attachment-tray";
import { useCompose } from "./compose-provider";
import { MAX_TOTAL_BYTES, type ComposeInit, type DraftBody } from "./compose-types";
import { DraftSaver } from "./draft-saver";
import { EmailPreviewDialog } from "./email-preview";
import { RecipientInput } from "./recipient-input";
import { EditorToolbar, RichEditor } from "./rich-editor";
import { FollowUpMenu, FormatMenu, ScheduleMenu, SignatureMenu } from "./send-options";
import { TemplatePicker } from "./template-picker";
import { useUploads } from "./use-uploads";

const MENTIONS_FILE = /\b(attach(ed|ment|ments|ing)?|enclosed|brochure is here|pfa)\b/i;

interface PendingSend {
    sendAt?: string;
    issues: string[];
}

export function ComposeForm({
    init,
    variant,
    onDone,
    onSubjectChange,
    onPopOut,
}: {
    init: ComposeInit;
    variant: "window" | "inline";
    onDone: () => void;
    onSubjectChange?: (subject: string) => void;
    onPopOut?: (init: ComposeInit) => void;
}) {
    const router = useRouter();
    const compose = useCompose();
    const { data: me } = useMe();
    const preferences = usePreferences();
    const { data: workspace } = useWorkspace();
    const { data: plans } = useSequences();
    const { data: automation } = useAutomationSettings();
    const send = useSendEmail();

    const isReply = init.mode === "reply" || init.mode === "reply_all";
    const hasSource = init.mode !== "new" && Boolean(init.threadId);

    const [to, setTo] = useState(init.to ?? []);
    const [cc, setCc] = useState(init.cc ?? []);
    const [bcc, setBcc] = useState(init.bcc ?? []);
    const [showCc, setShowCc] = useState((init.cc?.length ?? 0) > 0);
    const [showBcc, setShowBcc] = useState((init.bcc?.length ?? 0) > 0);
    const [subject, setSubject] = useState(init.subject ?? "");
    const [initialHtml] = useState(() => stripLegacySignature(init.bodyHtml ?? ""));
    const [html, setHtml] = useState(initialHtml);
    const [includeQuote, setIncludeQuote] = useState(init.includeQuote ?? hasSource);
    const [attachments, setAttachments] = useState<DraftAttachment[]>(init.attachments ?? []);
    const [pickedForward, setPickedForward] = useState<number[] | null>(init.forwardAttachments ?? null);
    const [pickedFormat, setPickedFormat] = useState<EmailFormat | null>(init.format ?? null);
    const [pickedSignature, setPickedSignature] = useState<string | null | undefined>(init.signatureId);
    const [pickedPlan, setPickedPlan] = useState<string | null | undefined>(undefined);
    const [editor, setEditor] = useState<Editor | null>(null);
    const [formatting, setFormatting] = useDevice("dynarock.compose.toolbar", true);
    const [aiWarnings, setAiWarnings] = useState<string[]>([]);
    const [confirm, setConfirm] = useState<PendingSend | null>(null);
    const [preview, setPreview] = useState<SendInput | null>(null);
    const [dragging, setDragging] = useState(false);
    const [dirty, setDirty] = useState(Boolean(init.touched));
    const fileInput = useRef<HTMLInputElement>(null);
    const attempt = useRef({ snapshot: "", token: "" });

    const [saver] = useState(() => new DraftSaver(me?.id ?? "unknown", init.draftId ?? null));
    const saveStatus = useSyncExternalStore(saver.subscribe, saver.getStatus, saver.getStatus);

    const thread = useQuery({ ...threadQuery(init.threadId ?? ""), enabled: hasSource });
    const source =
        thread.data?.messages.find((m) => m.id === init.replyToMessageId) ?? thread.data?.messages.at(-1) ?? null;
    const originalFiles = init.mode === "forward" ? (source?.attachments ?? []) : [];
    const forwarded = init.mode === "forward" ? (pickedForward ?? originalFiles.map((a) => a.index)) : [];

    const signatures = me?.signatures ?? [];
    const defaultSignature = isReply && !preferences.signatureOnReplies ? null : (me?.defaultSignatureId ?? null);
    const signatureId = pickedSignature === undefined ? defaultSignature : pickedSignature;
    const preferredFormat =
        preferences.emailFormat === "workspace"
            ? (workspace?.email.defaultFormat ?? "branded")
            : preferences.emailFormat;
    const format = pickedFormat ?? (init.mode === "new" ? preferredFormat : "simple");

    const activePlans = (plans ?? []).filter((p) => p.active && p.steps.length > 0);
    const defaultPlan =
        activePlans.find((p) => p.id === automation?.defaultSequenceId)?.id ?? activePlans[0]?.id ?? null;
    const planId =
        init.mode === "forward"
            ? null
            : pickedPlan === undefined
              ? init.mode === "new" && preferences.followUpDefault === "on"
                  ? defaultPlan
                  : null
              : pickedPlan;

    const uploads = useUploads((file) => {
        setDirty(true);
        setAttachments((list) => [...list, file]);
    });

    const totalBytes =
        attachments.reduce((sum, a) => sum + a.size, 0) +
        originalFiles.filter((a) => forwarded.includes(a.index)).reduce((sum, a) => sum + a.size, 0);

    const touch =
        <T,>(setter: (v: T) => void) =>
        (v: T) => {
            setDirty(true);
            setter(v);
        };

    const body: DraftBody = {
        mode: init.mode,
        threadId: init.threadId ?? null,
        replyToMessageId: init.replyToMessageId ?? null,
        to,
        cc,
        bcc,
        subject: subject.slice(0, 300),
        html,
        attachments,
        format: pickedFormat,
        signatureId: signatureId,
        includeQuote,
        forwardAttachments: forwarded,
    };
    const snapshot = JSON.stringify(body);

    useEffect(() => {
        if (dirty) saver.update(JSON.parse(snapshot) as DraftBody);
    }, [dirty, snapshot, saver]);

    useEffect(() => {
        const flush = () => void saver.flush();
        const onHide = () => document.visibilityState === "hidden" && flush();
        document.addEventListener("visibilitychange", onHide);
        window.addEventListener("online", flush);
        return () => {
            document.removeEventListener("visibilitychange", onHide);
            window.removeEventListener("online", flush);
            flush();
        };
    }, [saver]);

    useEffect(() => onSubjectChange?.(subject), [subject, onSubjectChange]);

    const setBodyHtml = (next: string) => {
        editor?.commands.setContent(next, { emitUpdate: false });
        setHtml(next);
        setDirty(true);
    };

    const applyText = (next: { html: string; subject?: string }, how: "replace" | "append", done: string) => {
        const before = { html, subject };
        setBodyHtml(how === "append" && plainText(html) ? `${html}${next.html}` : next.html);
        if (next.subject && !subject.trim()) setSubject(next.subject);
        toast.success(done, {
            action: {
                label: "Undo",
                onClick: () => {
                    setBodyHtml(before.html);
                    setSubject(before.subject);
                },
            },
        });
    };

    const addFiles = (files: File[]) => {
        uploads.add(files, totalBytes, attachments.length + forwarded.length);
        if (fileInput.current) fileInput.current.value = "";
    };

    const recipients = [...to, ...cc, ...bcc];
    const invalid = recipients.filter((e) => !isEmail(e));

    const sendInput = (): SendInput => ({
        mode: init.mode,
        threadId: init.threadId,
        replyToMessageId: init.replyToMessageId,
        to,
        cc,
        bcc,
        subject,
        html,
        attachmentFileIds: attachments.map((a) => a.fileId),
        format,
        signatureId,
        includeQuote: hasSource && includeQuote,
        forwardAttachments: forwarded,
    });

    const request = ({ sendAt, ask = false }: { sendAt?: string; ask?: boolean } = {}) => {
        if (send.isPending) return;
        if (recipients.length === 0) {
            toast.error("Add at least one recipient");
            return;
        }
        if (invalid.length > 0) {
            toast.error("Check the recipients", {
                description: `${invalid.join(", ")} isn’t a complete email address.`,
            });
            return;
        }
        if (uploads.busy) {
            toast.error("Wait for the attachments to finish uploading");
            return;
        }
        if (totalBytes > MAX_TOTAL_BYTES) {
            toast.error("The attachments are over 20 MB in total", {
                description: "Remove a file or share a link instead.",
            });
            return;
        }
        const issues: string[] = [];
        if (uploads.items.some((i) => i.error)) issues.push("A file didn’t upload and won’t be included.");
        if (preferences.remindSubject && init.mode === "new" && !subject.trim()) issues.push("There’s no subject.");
        if (!plainText(html) && init.mode !== "forward") issues.push("The message is empty.");
        if (
            preferences.remindAttachment &&
            attachments.length + forwarded.length === 0 &&
            MENTIONS_FILE.test(`${subject} ${plainText(html)}`)
        )
            issues.push("You mention an attachment, but nothing is attached.");
        if (issues.length > 0 || ask || preferences.confirmSend) setConfirm({ sendAt, issues });
        else void deliver(sendAt);
    };

    const deliver = async (sendAt?: string) => {
        setConfirm(null);
        await saver.flush();
        const input: SendInput = {
            ...sendInput(),
            draftId: saver.draftId ?? undefined,
            followUp: planId ? { sequenceId: planId } : null,
            sendAt,
            undoSeconds: !sendAt && preferences.undoSeconds > 0 ? preferences.undoSeconds : undefined,
        };
        const key = JSON.stringify(input);
        if (attempt.current.snapshot !== key) attempt.current = { snapshot: key, token: crypto.randomUUID() };
        send.mutate(
            { ...input, clientToken: attempt.current.token },
            {
                onSuccess: (result) => {
                    void saver.finish();
                    if (result.undoable && result.scheduledId && result.sendAt) {
                        compose.hold({
                            scheduledId: result.scheduledId,
                            sendAt: result.sendAt,
                            recipients,
                            followUps: Boolean(planId),
                            isNew: init.mode === "new",
                            restore: {
                                ...init,
                                to,
                                cc,
                                bcc,
                                subject,
                                bodyHtml: html,
                                attachments,
                                format: pickedFormat,
                                signatureId,
                                includeQuote,
                                forwardAttachments: forwarded,
                                draftId: saver.draftId ?? undefined,
                                touched: true,
                            },
                        });
                    } else if (result.scheduled && result.sendAt) {
                        toast.success(`Scheduled for ${whenLabel(result.sendAt)}`, {
                            action: { label: "View", onClick: () => router.push("/follow-ups?tab=later") },
                        });
                    } else {
                        toast.success(planId ? "Email sent, follow-ups scheduled" : "Email sent");
                    }
                    onDone();
                },
                onError: (e) =>
                    toast.error("Not sent. Your draft is safe.", { description: errorMessage(e), duration: 10_000 }),
            },
        );
    };

    const discard = () => {
        const restore: ComposeInit = {
            ...init,
            to,
            cc,
            bcc,
            subject,
            bodyHtml: html,
            attachments,
            draftId: undefined,
            format: pickedFormat,
            signatureId,
            includeQuote,
            forwardAttachments: forwarded,
            touched: true,
        };
        const worthKeeping = Boolean(plainText(html) || attachments.length);
        void saver.discard();
        onDone();
        if (worthKeeping) toast("Draft discarded", { action: { label: "Undo", onClick: () => compose.open(restore) } });
    };

    const popOut = async () => {
        await saver.flush();
        await saver.finish();
        onPopOut?.({
            ...init,
            to,
            cc,
            bcc,
            subject,
            bodyHtml: html,
            attachments,
            format: pickedFormat,
            signatureId,
            includeQuote,
            forwardAttachments: forwarded,
            draftId: saver.draftId ?? undefined,
        });
    };

    const statusText = {
        idle: "",
        saving: "Saving…",
        saved: dirty || init.draftId ? "Saved" : "",
        failed: "Not saved, retrying",
    }[saveStatus];

    return (
        <Card
            className={cn(
                "relative min-h-0 flex-1 gap-0 overflow-visible rounded-none py-0 ring-0",
                variant === "inline" && "rounded-lg border shadow-sm",
            )}
            onKeyDown={(e) => {
                if (!(e.ctrlKey || e.metaKey)) return;
                if (e.key === "Enter") {
                    e.preventDefault();
                    request({ ask: true });
                } else if (e.shiftKey && e.key.toLowerCase() === "p") {
                    e.preventDefault();
                    setPreview(sendInput());
                }
            }}
            onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("Files")) return;
                e.preventDefault();
                setDragging(true);
            }}
            onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={(e) => {
                if (e.dataTransfer.files.length === 0) return;
                e.preventDefault();
                setDragging(false);
                addFiles(Array.from(e.dataTransfer.files));
            }}
        >
            {dragging && (
                <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-info bg-card/90 text-sm font-medium">
                    Drop files to attach
                </div>
            )}
            <RecipientInput
                label="To"
                value={to}
                onChange={touch(setTo)}
                autoFocus={to.length === 0}
                trailing={
                    <div className="flex shrink-0 items-center gap-0.5">
                        {!showCc && (
                            <Button type="button" variant="ghost" size="xs" onClick={() => setShowCc(true)}>
                                Cc
                            </Button>
                        )}
                        {!showBcc && (
                            <Button type="button" variant="ghost" size="xs" onClick={() => setShowBcc(true)}>
                                Bcc
                            </Button>
                        )}
                        {onPopOut && (
                            <IconButton label="Open in a window" size="icon-xs" onClick={() => void popOut()}>
                                <ExternalLink aria-hidden />
                            </IconButton>
                        )}
                    </div>
                }
            />
            {showCc && <RecipientInput label="Cc" value={cc} onChange={touch(setCc)} autoFocus={!init.cc?.length} />}
            {showBcc && (
                <RecipientInput label="Bcc" value={bcc} onChange={touch(setBcc)} autoFocus={!init.bcc?.length} />
            )}
            {(variant === "window" || !isReply) && (
                <Input
                    className="rounded-none border-0 border-b bg-transparent! px-3 font-medium placeholder:font-normal focus-visible:border-border focus-visible:ring-0"
                    placeholder="Subject"
                    maxLength={300}
                    value={subject}
                    onChange={(e) => touch(setSubject)(e.target.value)}
                    aria-label="Subject"
                />
            )}

            <RichEditor
                className={variant === "window" ? "flex-1" : "max-h-[45svh]"}
                initialHtml={initialHtml}
                onChange={touch(setHtml)}
                onEditor={setEditor}
                autoFocus={to.length > 0}
                toolbar={false}
                onFiles={addFiles}
            />

            {hasSource && (
                <div className="flex items-center gap-2 px-3 pb-1.5 text-xs text-muted-foreground">
                    <span className="min-w-0 truncate">
                        {includeQuote
                            ? source
                                ? `${init.mode === "forward" ? "Includes the original message from" : "Includes earlier messages from"} ${displayName(source.from)}`
                                : "Includes the original message"
                            : "Sending without the earlier messages"}
                    </span>
                    <Button
                        type="button"
                        variant="link"
                        size="xs"
                        className="h-5 px-0"
                        onClick={() => touch(setIncludeQuote)(!includeQuote)}
                    >
                        {includeQuote ? "Leave out" : "Include"}
                    </Button>
                </div>
            )}

            <AiWarnings warnings={aiWarnings} className="mx-3 mb-2 w-auto" />

            <AttachmentTray
                files={attachments}
                uploads={uploads.items}
                original={originalFiles}
                forwarded={forwarded}
                totalBytes={totalBytes}
                onRemove={(fileId) => touch(setAttachments)(attachments.filter((a) => a.fileId !== fileId))}
                onCancel={uploads.cancel}
                onRetry={uploads.retry}
                onForwarded={touch(setPickedForward)}
            />

            {formatting && editor && <EditorToolbar editor={editor} />}

            <div className="flex flex-wrap items-center gap-x-0.5 border-t px-2 py-0.5">
                {init.mode !== "forward" && (
                    <FollowUpMenu planId={planId} onChange={setPickedPlan} plans={activePlans} />
                )}
                <FormatMenu format={format} onChange={touch(setPickedFormat)} />
                <SignatureMenu signatures={signatures} value={signatureId} onChange={touch(setPickedSignature)} />
            </div>

            <div className="flex items-center gap-0.5 border-t px-2 py-1.5">
                <div className="mr-1 flex">
                    <Button
                        type="button"
                        className="rounded-r-none px-3.5"
                        onClick={() => request()}
                        disabled={send.isPending}
                    >
                        {send.isPending ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                        Send
                    </Button>
                    <ScheduleMenu onPick={(sendAt) => request({ sendAt })} disabled={send.isPending} />
                </div>
                <IconButton
                    label={formatting ? "Hide formatting" : "Show formatting"}
                    size="icon"
                    onClick={() => setFormatting(!formatting)}
                    aria-pressed={formatting}
                    className={cn(formatting && "bg-muted")}
                >
                    <ALargeSmall aria-hidden />
                </IconButton>
                <Input
                    ref={fileInput}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => addFiles(Array.from(e.target.files ?? []))}
                    aria-label="Choose files"
                    tabIndex={-1}
                />
                <IconButton label="Attach files (20 MB total)" size="icon" onClick={() => fileInput.current?.click()}>
                    <Paperclip aria-hidden />
                </IconButton>
                <TemplatePicker
                    to={to}
                    onPick={(t) => applyText(t, plainText(html) ? "append" : "replace", "Template added")}
                />
                <AiAssist
                    to={to}
                    threadId={init.threadId}
                    getBody={() => html}
                    onApply={(result, how) => {
                        applyText(result, how, "AI text added. Read it before sending.");
                        setAiWarnings(result.warnings);
                    }}
                />
                <IconButton label="Preview" shortcut="Ctrl Shift P" size="icon" onClick={() => setPreview(sendInput())}>
                    <Eye aria-hidden />
                </IconButton>
                <div
                    className="ml-auto flex min-w-0 items-center pr-1 text-xs text-muted-foreground"
                    aria-live="polite"
                >
                    {saveStatus === "failed" ? (
                        <Tip label="Kept on this computer. Click to try again now.">
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                className="min-w-0 shrink text-destructive hover:text-destructive"
                                onClick={() => void saver.flush()}
                            >
                                <CloudAlert aria-hidden />
                                <span className="truncate">{statusText}</span>
                            </Button>
                        </Tip>
                    ) : (
                        <span className="truncate">{statusText}</span>
                    )}
                </div>
                <IconButton label="Discard draft" size="icon" onClick={discard}>
                    <Trash2 aria-hidden />
                </IconButton>
            </div>

            <EmailPreviewDialog input={preview} onClose={() => setPreview(null)} />

            <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {confirm?.issues.length
                                ? confirm.sendAt
                                    ? "Schedule anyway?"
                                    : "Send anyway?"
                                : confirm?.sendAt
                                  ? "Schedule this email?"
                                  : "Send this email?"}
                        </AlertDialogTitle>
                        <AlertDialogDescription render={<div />}>
                            {confirm && confirm.issues.length > 0 && (
                                <ul className="mb-2 list-disc space-y-1 pl-4 text-left text-foreground">
                                    {confirm.issues.map((i) => (
                                        <li key={i}>{i}</li>
                                    ))}
                                </ul>
                            )}
                            <p className="text-left [overflow-wrap:anywhere]">
                                To {recipients.slice(0, 4).join(", ")}
                                {recipients.length > 4 ? ` and ${recipients.length - 4} more` : ""}
                                {confirm?.sendAt ? `, ${whenLabel(confirm.sendAt)}` : ""}.
                            </p>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep editing</AlertDialogCancel>
                        <AlertDialogAction onClick={() => void deliver(confirm?.sendAt)}>
                            {confirm?.sendAt ? "Schedule" : "Send"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}
