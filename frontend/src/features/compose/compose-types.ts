import type { ComposeMode, Draft, DraftAttachment, EmailFormat } from "@/lib/api";
import { plainText } from "@/lib/mail-format";

export interface ComposeInit {
    mode: ComposeMode;
    threadId?: string;
    replyToMessageId?: string;
    to?: string[];
    cc?: string[];
    bcc?: string[];
    subject?: string;
    bodyHtml?: string;
    draftId?: string;
    attachments?: DraftAttachment[];
    format?: EmailFormat | null;
    signatureId?: string | null;
    includeQuote?: boolean;
    forwardAttachments?: number[];
    backupKey?: string;
    touched?: boolean;
}

export type DraftBody = Omit<Draft, "id" | "updatedAt">;

export const MAX_FILES = 10;
export const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

export const isBlankBody = (d: DraftBody) =>
    d.to.length + d.cc.length + d.bcc.length + d.attachments.length === 0 && !d.subject.trim() && !plainText(d.html);

export const initFromDraft = (d: Draft): ComposeInit => ({
    ...initFromBody(d),
    draftId: d.id,
});

export const initFromBody = (d: DraftBody): ComposeInit => ({
    mode: d.mode,
    threadId: d.threadId ?? undefined,
    replyToMessageId: d.replyToMessageId ?? undefined,
    to: d.to,
    cc: d.cc,
    bcc: d.bcc,
    subject: d.subject,
    bodyHtml: d.html,
    attachments: d.attachments,
    format: d.format,
    signatureId: d.signatureId,
    includeQuote: d.includeQuote,
    forwardAttachments: d.forwardAttachments,
});
