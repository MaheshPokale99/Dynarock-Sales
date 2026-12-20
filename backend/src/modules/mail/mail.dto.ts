import { decodeEntities, type Address } from "../../integrations/gmail/mime.js";
import type { MessageDoc, ThreadDoc } from "./mail.model.js";
import { isUnreadFor, type Viewer } from "./read-state.js";

export const toThreadDto = (t: ThreadDoc, viewer: Viewer) => ({
    id: t._id.toHexString(),
    subject: t.subject,
    participants: t.participants,
    snippet: decodeEntities(t.snippet),
    messageCount: t.messageCount,
    lastMessageAt: t.lastMessageAt,
    lastMessageDirection: t.lastMessageDirection,
    lastInboundAt: t.lastInboundAt,
    lastOutboundAt: t.lastOutboundAt,
    state: t.state,
    unread: isUnreadFor(t, viewer),
    hasAttachments: t.hasAttachments,
    senderIds: t.senderIds.map((id) => id.toHexString()),
    startedBy: t.startedBy?.toHexString() ?? null,
    contactIds: (t.contactIds ?? []).map((id) => id.toHexString()),
    organizationId: t.organizationId?.toHexString() ?? null,
    latestIntent: t.latestIntent ?? null,
    aiSummary: t.aiSummary ?? "",
    starred: (t.starredBy ?? []).some((id) => id.toHexString() === viewer.id),
    pinned: t.pinned ?? false,
    snoozedUntil: t.snoozedUntil && t.snoozedUntil > new Date() ? t.snoozedUntil : null,
    updatedAt: t.updatedAt,
});

export const toMessageDto = (m: MessageDoc) => ({
    id: m._id.toHexString(),
    direction: m.direction,
    from: m.from,
    to: m.to,
    cc: m.cc,
    bcc: m.bcc,
    subject: m.subject,
    html: m.html,
    snippet: decodeEntities(m.snippet),
    attachments: m.attachments.map((a, index) => ({
        index,
        filename: a.filename,
        mimeType: a.mimeType,
        size: a.size,
        contentId: a.contentId ?? null,
    })),
    sentAt: m.sentAt,
    sentByUserId: m.sentByUserId?.toHexString() ?? null,
    origin: m.origin,
    isAutoReply: m.isAutoReply,
    classification: m.classification ?? null,
});

export type ThreadDto = ReturnType<typeof toThreadDto>;
export type MessageDto = ReturnType<typeof toMessageDto>;

const unnamed = (a: Address) => !a.name.trim() || a.name.toLowerCase() === a.email.split("@")[0];

export const unnamedEmails = (people: Address[]) => people.filter(unnamed).map((a) => a.email);

export const withNames = (people: Address[], names: Map<string, string>): Address[] =>
    people.map((a) => (unnamed(a) ? { email: a.email, name: names.get(a.email) ?? a.name } : a));

export const nameThreads = (threads: ThreadDto[], names: Map<string, string>): ThreadDto[] =>
    threads.map((t) => ({ ...t, participants: withNames(t.participants, names) }));

export const nameMessages = (messages: MessageDto[], names: Map<string, string>): MessageDto[] =>
    messages.map((m) => ({
        ...m,
        from: withNames([m.from], names)[0]!,
        to: withNames(m.to, names),
        cc: withNames(m.cc, names),
    }));
