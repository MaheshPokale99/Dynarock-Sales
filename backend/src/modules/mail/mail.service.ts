import {
    AppError,
    ConflictError,
    NotFoundError,
    UpstreamError,
    ValidationError,
} from "../../common/errors/app-error.js";
import type { Logger } from "../../common/logger/logger.js";
import { GmailError, type GmailApi } from "../../integrations/gmail/gmail.types.js";
import { buildRawMessage, htmlToText, textToHtml, type OutgoingAttachment } from "../../integrations/gmail/mime.js";
import type { ActivitiesRepository } from "../activities/activities.repository.js";
import { startOfLocalDay } from "../automation/send-window.js";
import type { ContactsService } from "../contacts/contacts.service.js";
import type { ComposeMode } from "../drafts/draft.model.js";
import type { DraftsRepository } from "../drafts/drafts.repository.js";
import { MAX_UPLOAD_BYTES, type FilesService } from "../files/files.service.js";
import type { MailboxService } from "../mailbox/mailbox.service.js";
import type { User } from "../users/users.types.js";
import type { WorkspaceService } from "../workspace/workspace.service.js";
import { composeEmail, type EmailFormat } from "./email-layout.js";
import { nameMessages, nameThreads, toMessageDto, toThreadDto, unnamedEmails } from "./mail.dto.js";
import type { MessageDoc, MessageOrigin, ThreadDoc } from "./mail.model.js";
import type { MailRepository, ThreadQuery } from "./mail.repository.js";
import type { MailSyncService } from "./mail-sync.service.js";

const PAGE_SIZE = 30;
const MAX_REFERENCES = 20;
const MAX_RECIPIENTS = 50;
const MAX_SUGGESTIONS = 8;
const LIMIT_TIMEZONE = "Asia/Kolkata";

export interface SendInput {
    mode: ComposeMode;
    threadId?: string;
    replyToMessageId?: string;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    attachmentFileIds: string[];
    draftId?: string;
    format?: EmailFormat;
    signatureId?: string | null;
    includeQuote?: boolean;
    forwardAttachments?: number[];
}

export interface ThreadPatch {
    unread?: boolean;
    closed?: boolean;
    starred?: boolean;
    pinned?: boolean;
    snoozedUntil?: Date | null;
}

interface SendOptions {
    origin?: MessageOrigin;
    listUnsubscribe?: string;
}

const ORIGINS: Record<ComposeMode, MessageOrigin> = {
    new: "app_compose",
    reply: "app_reply",
    reply_all: "app_reply",
    forward: "app_forward",
};

function defaultSubject(mode: ComposeMode, threadSubject: string) {
    if (mode === "new") return "(no subject)";
    return `${mode === "forward" ? "Fwd" : "Re"}: ${threadSubject}`;
}

interface Deps {
    mail: MailRepository;
    sync: MailSyncService;
    mailbox: MailboxService;
    files: FilesService;
    drafts: DraftsRepository;
    activities: ActivitiesRepository;
    contacts: Pick<ContactsService, "blockedRecipients" | "forThread" | "namesByEmail" | "suggest">;
    workspace: WorkspaceService;
    logger: Logger;
    now?: () => Date;
}

export class MailService {
    private readonly now: () => Date;

    constructor(private readonly deps: Deps) {
        this.now = deps.now ?? (() => new Date());
    }

    async list(user: User, query: Omit<ThreadQuery, "limit" | "viewer">) {
        const [threads, counts] = await Promise.all([
            this.deps.mail.listThreads({ ...query, viewer: user, limit: PAGE_SIZE + 1 }),
            this.deps.mail.counts(user),
        ]);
        const pinsFirst = !query.before && query.sort !== "oldest" && !["sent", "snoozed"].includes(query.folder);
        const size = PAGE_SIZE + (pinsFirst ? threads.filter((t) => t.pinned).length : 0);
        const more = threads.length > size;
        const page = threads.slice(0, size);
        const last = page.at(-1);
        const cursor = query.folder === "sent" ? last?.lastOutboundAt : last?.lastMessageAt;
        const names = await this.deps.contacts.namesByEmail(unnamedEmails(page.flatMap((t) => t.participants)));
        return {
            threads: nameThreads(
                page.map((t) => toThreadDto(t, user)),
                names,
            ),
            nextBefore: more && cursor ? cursor.toISOString() : null,
            nextBeforeId: more && last ? last._id.toHexString() : null,
            counts,
        };
    }

    counts(user: User) {
        return this.deps.mail.counts(user);
    }

    async detail(user: User, threadId: string) {
        const thread = await this.requireThread(threadId);
        const [messages, contacts, version] = await Promise.all([
            this.deps.mail.messagesOf(thread._id, true),
            this.deps.contacts.forThread(thread.contactIds ?? []),
            this.deps.mail.version(),
        ]);
        const names = await this.deps.contacts.namesByEmail(
            unnamedEmails([...thread.participants, ...messages.flatMap((m) => [m.from, ...m.to, ...m.cc])]),
        );
        return {
            thread: nameThreads([toThreadDto(thread, user)], names)[0]!,
            messages: nameMessages(messages.map(toMessageDto), names),
            contacts,
            version,
        };
    }

    async update(user: User, threadId: string, patch: ThreadPatch) {
        const thread = await this.requireThread(threadId);
        if (patch.snoozedUntil && patch.snoozedUntil <= this.now()) {
            throw new ValidationError("Pick a time in the future");
        }
        const state: ThreadDoc["state"] | undefined =
            patch.closed === undefined
                ? undefined
                : patch.closed
                  ? "closed"
                  : thread.lastMessageDirection === "inbound"
                    ? "needs_reply"
                    : "awaiting_reply";
        if (patch.starred !== undefined) await this.deps.mail.setStar(thread._id, user.id, patch.starred);
        if (patch.unread !== undefined) await this.deps.mail.setRead(thread._id, user.id, !patch.unread);
        const set = {
            ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
            ...(patch.snoozedUntil !== undefined ? { snoozedUntil: patch.snoozedUntil } : {}),
            ...(state ? { state } : {}),
        };
        const updated = Object.keys(set).length
            ? await this.deps.mail.updateThread(thread._id, set)
            : await this.deps.mail.findThread(threadId);
        if (patch.unread === false && thread.unread && !thread.readBy?.length) void this.markReadInGmail(thread);
        return toThreadDto(updated ?? thread, user);
    }

    async updateMany(user: User, ids: string[], patch: ThreadPatch) {
        const results = await Promise.allSettled([...new Set(ids)].map((id) => this.update(user, id, patch)));
        const updated = results.filter((r) => r.status === "fulfilled").length;
        return { updated, failed: results.length - updated };
    }

    private async checkRecipients(user: User, input: SendInput): Promise<string[]> {
        const recipients = [...new Set([...input.to, ...input.cc, ...input.bcc])];
        if (recipients.length === 0) throw new ValidationError("Add at least one recipient");
        if (recipients.length > MAX_RECIPIENTS) {
            throw new ValidationError(`One email can go to at most ${MAX_RECIPIENTS} people in total (To, Cc and Bcc)`);
        }
        await this.checkDailyLimits(user);
        const blocked = await this.deps.contacts.blockedRecipients(recipients);
        if (blocked.length > 0) {
            throw new ConflictError(
                `Can't email ${blocked.map((c) => c.email).join(", ")}.`,
                blocked.map(
                    (c) =>
                        `${c.email} is marked ${c.status.replace(/_/g, " ")}. Remove them or change it on their contact page.`,
                ),
            );
        }
        return recipients;
    }

    private async baseMessage(input: Pick<SendInput, "mode" | "threadId" | "replyToMessageId">) {
        if (input.mode === "new") return { thread: null, base: null };
        if (!input.threadId) throw new ValidationError("threadId is required to reply or forward");
        const thread = await this.requireThread(input.threadId);
        const messages = await this.deps.mail.messagesOf(thread._id, true);
        const base = input.replyToMessageId
            ? (messages.find((m) => m._id.toHexString() === input.replyToMessageId) ?? null)
            : (messages.at(-1) ?? null);
        if (!base) throw new NotFoundError("The message you're replying to was not found");
        return { thread, base };
    }

    private async render(
        user: User,
        input: Pick<SendInput, "mode" | "html" | "format" | "signatureId" | "includeQuote">,
        base: MessageDoc | null,
        unsubscribeUrl?: string,
    ): Promise<{ html: string; format: EmailFormat }> {
        const [brand, settings] = await Promise.all([this.deps.workspace.brand(), this.deps.workspace.settings()]);
        const format = input.format ?? settings.email.defaultFormat;
        const signatureHtml =
            input.signatureId === "default"
                ? user.signatureHtml
                : user.signatures.find((s) => s.id === input.signatureId)?.html;
        const quote =
            input.includeQuote && base
                ? {
                      kind: input.mode === "forward" ? ("forward" as const) : ("reply" as const),
                      message: {
                          from: base.from,
                          to: base.to,
                          cc: base.cc,
                          subject: base.subject,
                          sentAt: base.sentAt,
                          html: base.html || textToHtml(base.text),
                          outbound: base.direction === "outbound",
                      },
                  }
                : null;
        return {
            html: composeEmail({ body: input.html, format, signatureHtml, unsubscribeUrl, quote }, brand),
            format,
        };
    }

    async preview(user: User, input: SendInput) {
        const { thread, base } = input.threadId ? await this.baseMessage(input) : { thread: null, base: null };
        const rendered = await this.render(user, input, base);
        return {
            ...rendered,
            text: htmlToText(rendered.html),
            subject: input.subject.trim() || defaultSubject(input.mode, thread?.subject ?? ""),
            from: { name: await this.senderName(user), email: this.deps.mailbox.address },
        };
    }

    async validate(user: User, input: SendInput): Promise<void> {
        await this.checkRecipients(user, input);
        await this.deps.mailbox.connected();
        const { base } = await this.baseMessage(input);
        const room = MAX_UPLOAD_BYTES - this.forwardedSize(base, input.forwardAttachments);
        await this.deps.files.checkForSending(input.attachmentFileIds, user, room);
    }

    async send(user: User, input: SendInput, options: SendOptions = {}) {
        const recipients = await this.checkRecipients(user, input);
        const { doc, api } = await this.deps.mailbox.connected();
        const { thread, base } = await this.baseMessage(input);
        const attachments = await this.loadAttachments(input, user, base, api);
        const { html } = await this.render(user, input, base, options.listUnsubscribe);
        const answering = input.mode === "forward" ? null : base;
        const raw = await buildRawMessage({
            from: { email: doc.email, name: await this.senderName(user) },
            to: input.to,
            cc: input.cc,
            bcc: input.bcc,
            subject: input.subject.trim() || defaultSubject(input.mode, thread?.subject ?? ""),
            html,
            inReplyTo: answering?.rfcMessageId,
            references: answering
                ? [...answering.references, answering.rfcMessageId].slice(-MAX_REFERENCES)
                : undefined,
            attachments,
            listUnsubscribe: options.listUnsubscribe,
        });

        let sentId: string;
        try {
            sentId = (await api.send(raw, thread?.gmailThreadId)).id;
        } catch (error) {
            if (error instanceof AppError) throw error;
            this.deps.logger.error({ err: error }, "Gmail send failed");
            const refused = error instanceof GmailError && error.status < 500;
            throw new UpstreamError(
                refused
                    ? `Gmail couldn't send the email: ${error.message}. Nothing was sent; try again.`
                    : "Gmail didn't confirm the email. Check Sent before you try again, so it doesn't go out twice.",
                refused ? "SEND_REFUSED" : "SEND_UNCONFIRMED",
            );
        }

        const saved = await this.deps.sync.ingest(doc, await api.getMessage(sentId), {
            sentByUserId: user.id,
            origin: options.origin ?? ORIGINS[input.mode],
        });
        if (!saved)
            throw new UpstreamError(
                "The email was sent but couldn't be saved. It will appear after the next sync.",
                "SEND_UNCONFIRMED",
            );

        if (input.draftId) await this.deps.drafts.deleteOwn(input.draftId, user.id);
        await this.deps.activities.record({
            actor: { type: "user", userId: user.id },
            action: "email.sent",
            threadId: saved.thread._id.toHexString(),
            entity: { type: "message", id: saved.message._id.toHexString() },
            meta: { mode: input.mode, recipients: recipients.length, attachments: attachments.length },
        });
        return { threadId: saved.thread._id.toHexString(), messageId: saved.message._id.toHexString() };
    }

    private async senderName(user: User) {
        const suffix = (await this.deps.workspace.settings()).email.senderSuffix.trim();
        return suffix ? `${user.name} (${suffix})` : user.name;
    }

    async attachment(messageId: string, index: number) {
        const message = await this.deps.mail.findMessage(messageId);
        const attachment = message?.attachments[index];
        if (!message || !attachment) throw new NotFoundError("Attachment not found");
        const { api } = await this.deps.mailbox.connected();
        const content = await api.getAttachment(message.gmailMessageId, attachment.gmailAttachmentId);
        return { filename: attachment.filename, mimeType: attachment.mimeType, content };
    }

    async recipients(q: string) {
        const text = q.trim();
        if (text.length < 2) return [];
        const [contacts, earlier] = await Promise.all([
            this.deps.contacts.suggest(text, MAX_SUGGESTIONS),
            this.deps.mail.recipientSuggestions(text, MAX_SUGGESTIONS),
        ]);
        const known = new Set(contacts.map((c) => c.email));
        return [...contacts, ...earlier.filter((e) => !known.has(e.email))].slice(0, MAX_SUGGESTIONS);
    }

    private async requireThread(id: string): Promise<ThreadDoc> {
        const thread = await this.deps.mail.findThread(id);
        if (!thread) throw new NotFoundError("Conversation not found");
        return thread;
    }

    private forwardedSize(base: MessageDoc | null, indexes: number[] = []) {
        return [...new Set(indexes)].reduce((sum, i) => sum + (base?.attachments[i]?.size ?? 0), 0);
    }

    private async loadAttachments(
        input: SendInput,
        user: User,
        base: MessageDoc | null,
        api: GmailApi,
    ): Promise<OutgoingAttachment[]> {
        const picked = [...new Set(input.forwardAttachments ?? [])].flatMap((i) => base?.attachments[i] ?? []);
        const room = MAX_UPLOAD_BYTES - picked.reduce((sum, a) => sum + a.size, 0);
        if (room < 0) throw new ValidationError("Attachments can be at most 20 MB in total");
        const files = input.attachmentFileIds.length
            ? await this.deps.files.readForSending(input.attachmentFileIds, user, room)
            : [];
        const forwarded: OutgoingAttachment[] = [];
        for (const a of picked) {
            forwarded.push({
                filename: a.filename,
                contentType: a.mimeType,
                content: await api.getAttachment(base!.gmailMessageId, a.gmailAttachmentId),
            });
        }
        return [
            ...forwarded,
            ...files.map((f) => ({ filename: f.filename, contentType: f.mimeType, content: f.content })),
        ];
    }

    private async checkDailyLimits(user: User) {
        const since = startOfLocalDay(this.now(), LIMIT_TIMEZONE);
        const [{ limits }, mine, all] = await Promise.all([
            this.deps.workspace.settings(),
            this.deps.mail.countSentSince(since, user.id),
            this.deps.mail.countSentSince(since),
        ]);
        if (all >= limits.mailboxDailySends) {
            throw new AppError(
                "The shared mailbox has reached today's sending limit. It resets at midnight India time.",
                429,
                "MAILBOX_DAILY_LIMIT",
            );
        }
        if (mine >= limits.userDailySends) {
            throw new AppError(
                `You've sent ${mine} emails today, the daily limit. It resets at midnight India time.`,
                429,
                "USER_DAILY_LIMIT",
            );
        }
    }

    private async markReadInGmail(thread: ThreadDoc) {
        try {
            const { api } = await this.deps.mailbox.connected();
            const messages = await this.deps.mail.messagesOf(thread._id);
            for (const m of messages) {
                if (m.labelIds.includes("UNREAD")) await api.modifyLabels(m.gmailMessageId, [], ["UNREAD"]);
            }
        } catch (error) {
            this.deps.logger.warn({ err: error }, "Couldn't mark the conversation read in Gmail");
        }
    }
}
