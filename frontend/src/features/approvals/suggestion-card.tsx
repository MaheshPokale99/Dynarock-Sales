"use client";

import { ExternalLink, Eye, Send, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { FlatCard } from "@/components/common/flat-card";
import { IntentBadge } from "@/components/common/intent-badge";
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
import { Field, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useRejectSuggestion, useSendSuggestion } from "@/hooks/use-ai";
import { useMe } from "@/hooks/use-auth";
import { errorMessage, type EmailFormat, type SendInput, type Suggestion } from "@/lib/api";
import { displayName, fullTime, isEmail, listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { AiWarnings } from "../compose/ai-assist";
import { EmailPreviewDialog } from "../compose/email-preview";
import { RecipientInput } from "../compose/recipient-input";
import { RichEditor } from "../compose/rich-editor";
import { FormatMenu, SignatureMenu } from "../compose/send-options";

const LONG = 420;

export function SuggestionCard({
    suggestion,
    showThreadLink = true,
}: {
    suggestion: Suggestion;
    showThreadLink?: boolean;
}) {
    const { data: me } = useMe();
    const send = useSendSuggestion();
    const reject = useRejectSuggestion();
    const [html, setHtml] = useState(suggestion.html);
    const [to, setTo] = useState(suggestion.forMessage ? [suggestion.forMessage.from.email] : []);
    const [format, setFormat] = useState<EmailFormat>("simple");
    const [signatureId, setSignatureId] = useState<string | null>(
        me?.preferences.signatureOnReplies === false ? null : (me?.defaultSignatureId ?? null),
    );
    const [showEmail, setShowEmail] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState("");
    const [preview, setPreview] = useState<SendInput | null>(null);
    const from = suggestion.forMessage?.from;
    const text = suggestion.forMessage?.text ?? "";
    const busy = send.isPending || reject.isPending;

    const submit = () => {
        if (to.length === 0 || to.some((e) => !isEmail(e))) {
            toast.error("Check the recipients");
            return;
        }
        send.mutate(
            {
                id: suggestion.id,
                to,
                cc: [],
                bcc: [],
                subject: suggestion.subject,
                html,
                format,
                signatureId,
                includeQuote: true,
            },
            { onSuccess: () => toast.success("Reply sent"), onError: (e) => toast.error(errorMessage(e)) },
        );
    };

    const openPreview = () =>
        setPreview({
            mode: "reply",
            threadId: suggestion.threadId,
            replyToMessageId: suggestion.forMessageId,
            to,
            cc: [],
            bcc: [],
            subject: suggestion.subject,
            html,
            attachmentFileIds: [],
            format,
            signatureId,
            includeQuote: true,
        });

    return (
        <FlatCard role="article" className="@container">
            <div className={cn("grid", showThreadLink && "@4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
                {showThreadLink && (
                    <section
                        className="space-y-2 border-b bg-muted/30 p-4 @4xl:border-r @4xl:border-b-0"
                        aria-label="Client’s email"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{from ? displayName(from) : "Client"}</span>
                            {suggestion.intent && <IntentBadge intent={suggestion.intent} />}
                            {suggestion.forMessage && (
                                <time
                                    className="ml-auto text-xs text-muted-foreground"
                                    title={fullTime(suggestion.forMessage.sentAt)}
                                >
                                    {listTime(suggestion.forMessage.sentAt)}
                                </time>
                            )}
                        </div>
                        {suggestion.thread && <div className="text-sm font-medium">{suggestion.thread.subject}</div>}
                        {suggestion.forMessage?.summary && (
                            <p className="flex gap-1.5 text-sm text-muted-foreground">
                                <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                                {suggestion.forMessage.summary}
                            </p>
                        )}
                        {text && (
                            <p className="max-h-80 overflow-y-auto text-sm whitespace-pre-wrap">
                                {showEmail || text.length <= LONG ? text : `${text.slice(0, LONG).trimEnd()}…`}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                            {text.length > LONG && (
                                <Button
                                    variant="link"
                                    size="xs"
                                    className="px-0"
                                    onClick={() => setShowEmail((v) => !v)}
                                >
                                    {showEmail ? "Show less" : "Show the whole email"}
                                </Button>
                            )}
                            <Button
                                variant="link"
                                size="xs"
                                className="px-0"
                                nativeButton={false}
                                render={<Link href={`/inbox?f=all&t=${suggestion.threadId}`} />}
                            >
                                <ExternalLink data-icon="inline-start" />
                                Open conversation
                            </Button>
                        </div>
                    </section>
                )}

                <section className="flex min-w-0 flex-col" aria-label="Suggested reply">
                    <div className="border-b px-3 py-2 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                            <Sparkles className="size-4 text-info" aria-hidden />
                            Suggested reply
                        </div>
                        {suggestion.rationale && (
                            <p className="text-xs text-muted-foreground">{suggestion.rationale}</p>
                        )}
                    </div>
                    <RecipientInput label="To" value={to} onChange={setTo} />
                    <RichEditor className="max-h-96" initialHtml={suggestion.html} onChange={setHtml} label="Reply" />
                    <AiWarnings warnings={suggestion.warnings} className="mx-3 my-2 w-auto" />
                    <div className="flex flex-wrap items-center gap-x-1 border-t px-2 py-1">
                        <FormatMenu format={format} onChange={setFormat} />
                        <SignatureMenu
                            signatures={me?.signatures ?? []}
                            value={signatureId}
                            onChange={setSignatureId}
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2">
                        <Button onClick={submit} disabled={busy}>
                            {send.isPending ? <Spinner data-icon="inline-start" /> : <Send data-icon="inline-start" />}
                            Approve and send
                        </Button>
                        <Button variant="outline" onClick={openPreview} disabled={busy}>
                            <Eye data-icon="inline-start" />
                            Preview
                        </Button>
                        <Button variant="ghost" className="ml-auto" onClick={() => setRejecting(true)} disabled={busy}>
                            <X data-icon="inline-start" />
                            Reject
                        </Button>
                    </div>
                </section>
            </div>

            <EmailPreviewDialog input={preview} onClose={() => setPreview(null)} />
            <Dialog open={rejecting} onOpenChange={setRejecting}>
                <DialogContent className="sm:max-w-md">
                    <form
                        className="space-y-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            setRejecting(false);
                            reject.mutate(
                                { id: suggestion.id, reason: reason.trim() },
                                {
                                    onSuccess: () => toast.success("Draft rejected"),
                                    onError: (err) => toast.error(errorMessage(err)),
                                },
                            );
                        }}
                    >
                        <DialogHeader>
                            <DialogTitle>Reject this draft?</DialogTitle>
                            <DialogDescription>
                                The client gets nothing. You can still reply yourself from the conversation.
                            </DialogDescription>
                        </DialogHeader>
                        <Field>
                            <FieldLabel htmlFor={`reason-${suggestion.id}`}>Why? (optional)</FieldLabel>
                            <Textarea
                                id={`reason-${suggestion.id}`}
                                rows={2}
                                maxLength={500}
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="Wrong facts, too pushy, I’ll call them instead"
                            />
                        </Field>
                        <DialogFooter>
                            <DialogClose render={<Button type="button" variant="outline" />}>Keep it</DialogClose>
                            <Button type="submit" variant="destructive">
                                Reject draft
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </FlatCard>
    );
}
