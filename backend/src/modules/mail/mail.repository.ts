import { Types, type QueryFilter } from "mongoose";
import type { Models } from "../../database/models.js";
import type { ParsedMessage } from "../../integrations/gmail/mime.js";
import type { Intent } from "../ai/ai.model.js";
import type { MessageDoc, MessageOrigin, ThreadDoc, ThreadState } from "./mail.model.js";
import { unreadFilter, type Viewer } from "./read-state.js";

export const THREAD_FOLDERS = [
    "all",
    "needs_reply",
    "awaiting_reply",
    "sent",
    "unread",
    "starred",
    "snoozed",
    "closed",
] as const;
export type ThreadFolder = (typeof THREAD_FOLDERS)[number];

export interface ThreadQuery {
    folder: ThreadFolder;
    q?: string;
    sentBy?: string;
    before?: Date;
    beforeId?: string;
    sort?: "newest" | "oldest";
    from?: string;
    after?: Date;
    until?: Date;
    attachments?: boolean;
    intent?: Intent;
    unread?: boolean;
    viewer: Viewer;
    limit: number;
}

const TEXT_MATCH_LIMIT = 500;
const PINNED_LIMIT = 20;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export class MailRepository {
    constructor(private readonly models: Models) {}

    // Creates the thread on first sight; aggregates are filled by recomputeThread.
    async ensureThread(
        mailboxId: Types.ObjectId,
        gmailThreadId: string,
        first: { subject: string; sentAt: Date; direction: "inbound" | "outbound" },
    ) {
        const doc = await this.models.Thread.findOneAndUpdate(
            { mailboxId, gmailThreadId },
            {
                $setOnInsert: {
                    subject: first.subject,
                    lastMessageAt: first.sentAt,
                    lastMessageDirection: first.direction,
                    state: first.direction === "inbound" ? "needs_reply" : "awaiting_reply",
                },
            },
            { upsert: true, returnDocument: "after" },
        ).lean<ThreadDoc>();
        return doc;
    }

    // Inserts the message once; app metadata (who sent it) is applied even if sync saw it first.
    async upsertMessage(
        threadId: Types.ObjectId,
        mailboxId: Types.ObjectId,
        parsed: ParsedMessage,
        direction: "inbound" | "outbound",
        origin: MessageOrigin,
        sentByUserId: string | null,
    ): Promise<{ message: MessageDoc; created: boolean }> {
        const { gmailThreadId: _t, failedRecipients: _f, ...fields } = parsed;
        const appFields = sentByUserId ? { sentByUserId: new Types.ObjectId(sentByUserId), origin } : {};
        const result = (await this.models.Message.findOneAndUpdate(
            { gmailMessageId: parsed.gmailMessageId },
            {
                $setOnInsert: {
                    ...fields,
                    threadId,
                    mailboxId,
                    direction,
                    ...(sentByUserId ? {} : { origin, sentByUserId: null }),
                },
                ...(sentByUserId ? { $set: appFields } : {}),
            },
            { upsert: true, returnDocument: "after", includeResultMetadata: true },
        ).lean()) as unknown as { value: MessageDoc; lastErrorObject?: { updatedExisting?: boolean } };
        return { message: result.value, created: !result.lastErrorObject?.updatedExisting };
    }

    messagesOf(threadId: Types.ObjectId, full = false): Promise<MessageDoc[]> {
        const query = this.models.Message.find({ threadId }).sort({ sentAt: 1 });
        if (!full) query.select("-html -text");
        return query.lean<MessageDoc[]>();
    }

    findMessage(id: string): Promise<MessageDoc | null> {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
        return this.models.Message.findById(id).lean<MessageDoc>();
    }

    findThread(id: string): Promise<ThreadDoc | null> {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
        return this.models.Thread.findById(id).lean<ThreadDoc>();
    }

    async updateThread(id: Types.ObjectId, patch: Partial<Omit<ThreadDoc, "_id">>): Promise<ThreadDoc | null> {
        return this.models.Thread.findByIdAndUpdate(id, { $set: patch }, { returnDocument: "after" }).lean<ThreadDoc>();
    }

    private async threadFilter(query: ThreadQuery): Promise<QueryFilter<ThreadDoc>> {
        const and: QueryFilter<ThreadDoc>[] = [];
        const now = new Date();
        if (query.folder === "needs_reply" || query.folder === "awaiting_reply" || query.folder === "closed") {
            and.push({ state: query.folder satisfies ThreadState });
        } else if (query.folder === "unread") {
            and.push(unreadFilter(query.viewer));
        } else if (query.folder === "sent") {
            and.push({ lastOutboundAt: { $ne: null } });
        } else if (query.folder === "starred") {
            and.push({ starredBy: new Types.ObjectId(query.viewer.id) });
        }
        if (query.folder === "snoozed") {
            and.push({ snoozedUntil: { $gt: now } });
        } else if (["all", "needs_reply", "unread"].includes(query.folder) && !query.q) {
            and.push({ $or: [{ snoozedUntil: null }, { snoozedUntil: { $lte: now } }] });
        }
        if (query.sentBy && Types.ObjectId.isValid(query.sentBy)) {
            and.push({ senderIds: new Types.ObjectId(query.sentBy) });
        }
        if (query.unread !== undefined)
            and.push(query.unread ? unreadFilter(query.viewer) : { $nor: [unreadFilter(query.viewer)] });
        if (query.attachments !== undefined) and.push({ hasAttachments: query.attachments });
        if (query.intent) and.push({ latestIntent: query.intent });
        if (query.after) and.push({ lastMessageAt: { $gte: query.after } });
        if (query.until) and.push({ lastMessageAt: { $lte: query.until } });
        if (query.from) {
            const rx = new RegExp(escapeRegex(query.from), "i");
            and.push({ $or: [{ "participants.email": rx }, { "participants.name": rx }] });
        }
        if (query.q) {
            const rx = new RegExp(escapeRegex(query.q), "i");
            const inBody = await this.threadIdsWithText(query.q);
            and.push({
                $or: [
                    { subject: rx },
                    { snippet: rx },
                    { "participants.email": rx },
                    { "participants.name": rx },
                    ...(inBody.length ? [{ _id: { $in: inBody } }] : []),
                ],
            });
        }
        return and.length ? { $and: and } : {};
    }

    private async threadIdsWithText(q: string): Promise<Types.ObjectId[]> {
        const words = q
            .replace(/["\\-]/g, " ")
            .split(/\s+/)
            .filter((w) => w.length > 1);
        if (words.length === 0) return [];
        const hits = await this.models.Message.find({ $text: { $search: words.map((w) => `"${w}"`).join(" ") } })
            .select("threadId")
            .limit(TEXT_MATCH_LIMIT)
            .lean<{ threadId: Types.ObjectId }[]>()
            .catch(() => []);
        return [...new Map(hits.map((h) => [h.threadId.toHexString(), h.threadId])).values()];
    }

    async listThreads(query: ThreadQuery): Promise<ThreadDoc[]> {
        const sortField = query.folder === "sent" ? "lastOutboundAt" : "lastMessageAt";
        const oldest = query.sort === "oldest";
        const op = oldest ? "$gt" : "$lt";
        const base = await this.threadFilter(query);
        const pinsFirst = !oldest && query.folder !== "sent" && query.folder !== "snoozed";
        const and: QueryFilter<ThreadDoc>[] = [base];
        if (pinsFirst) and.push({ pinned: { $ne: true } });
        if (query.before) {
            const older = { [sortField]: { [op]: query.before } } as QueryFilter<ThreadDoc>;
            const sameTime = {
                [sortField]: query.before,
                _id: { [op]: new Types.ObjectId(query.beforeId) },
            } as QueryFilter<ThreadDoc>;
            and.push(query.beforeId ? { $or: [older, sameTime] } : older);
        }
        const direction = oldest ? 1 : -1;
        const [pinned, page] = await Promise.all([
            pinsFirst && !query.before
                ? this.models.Thread.find({ $and: [base, { pinned: true }] })
                      .sort({ lastMessageAt: -1 })
                      .limit(PINNED_LIMIT)
                      .lean<ThreadDoc[]>()
                : [],
            this.models.Thread.find({ $and: and })
                .sort({ [sortField]: direction, _id: direction })
                .limit(query.limit)
                .lean<ThreadDoc[]>(),
        ]);
        return [...pinned, ...page];
    }

    async setStar(id: Types.ObjectId, userId: string, starred: boolean) {
        const user = new Types.ObjectId(userId);
        await this.models.Thread.updateOne(
            { _id: id },
            starred ? { $addToSet: { starredBy: user } } : { $pull: { starredBy: user } },
            { timestamps: false },
        );
    }

    async setRead(id: Types.ObjectId, userId: string, read: boolean) {
        const user = new Types.ObjectId(userId);
        await this.models.Thread.updateOne(
            { _id: id },
            read
                ? { $addToSet: { readBy: user }, $pull: { unreadBy: user } }
                : { $addToSet: { unreadBy: user }, $pull: { readBy: user } },
            { timestamps: false },
        );
    }

    threadsFor(filter: { contactIds?: Types.ObjectId[]; organizationId?: Types.ObjectId }, limit: number) {
        const or: QueryFilter<ThreadDoc>[] = [];
        if (filter.contactIds?.length) or.push({ contactIds: { $in: filter.contactIds } });
        if (filter.organizationId) or.push({ organizationId: filter.organizationId });
        if (or.length === 0) return Promise.resolve([] as ThreadDoc[]);
        return this.models.Thread.find({ $or: or }).sort({ lastMessageAt: -1 }).limit(limit).lean<ThreadDoc[]>();
    }

    async linkThread(threadId: Types.ObjectId, contactIds: Types.ObjectId[], organizationId: Types.ObjectId | null) {
        await this.models.Thread.updateOne({ _id: threadId }, { $addToSet: { contactIds: { $each: contactIds } } });
        if (organizationId) {
            await this.models.Thread.updateOne({ _id: threadId, organizationId: null }, { $set: { organizationId } });
        }
    }

    async setOrganizationForContacts(contactIds: Types.ObjectId[], organizationId: Types.ObjectId) {
        await this.models.Thread.updateMany(
            { contactIds: { $in: contactIds }, organizationId: null },
            { $set: { organizationId } },
        );
    }

    threadsWithoutContacts(): Promise<ThreadDoc[]> {
        return this.models.Thread.find({
            $or: [{ contactIds: { $size: 0 } }, { contactIds: { $exists: false } }],
        }).lean<ThreadDoc[]>();
    }

    // Emails the app sent since `since`, for one person or for the whole mailbox.
    countSentSince(since: Date, userId?: string): Promise<number> {
        return this.models.Message.countDocuments({
            direction: "outbound",
            sentByUserId: userId ? new Types.ObjectId(userId) : { $ne: null },
            sentAt: { $gte: since },
        });
    }

    async version(): Promise<string | null> {
        const latest = await this.models.Thread.findOne()
            .sort({ updatedAt: -1 })
            .select("updatedAt")
            .lean<{ updatedAt: Date }>();
        return latest?.updatedAt.toISOString() ?? null;
    }

    async counts(
        viewer: Viewer,
    ): Promise<{ needs_reply: number; unread: number; snoozed: number; version: string | null }> {
        const now = new Date();
        const awake: QueryFilter<ThreadDoc> = { $or: [{ snoozedUntil: null }, { snoozedUntil: { $lte: now } }] };
        const [needsReply, unread, snoozed, version] = await Promise.all([
            this.models.Thread.countDocuments({ state: "needs_reply", ...awake }),
            this.models.Thread.countDocuments({ $and: [unreadFilter(viewer), awake] }),
            this.models.Thread.countDocuments({ snoozedUntil: { $gt: now } }),
            this.version(),
        ]);
        return { needs_reply: needsReply, unread, snoozed, version };
    }

    async recipientSuggestions(q: string, limit: number): Promise<{ email: string; name: string }[]> {
        const rx = new RegExp(escapeRegex(q), "i");
        return this.models.Thread.aggregate<{ email: string; name: string }>([
            { $match: { $or: [{ "participants.email": rx }, { "participants.name": rx }] } },
            { $sort: { lastMessageAt: -1 } },
            { $unwind: "$participants" },
            { $match: { $or: [{ "participants.email": rx }, { "participants.name": rx }] } },
            {
                $group: {
                    _id: "$participants.email",
                    name: { $first: "$participants.name" },
                    last: { $max: "$lastMessageAt" },
                },
            },
            { $sort: { last: -1 } },
            { $limit: limit },
            { $project: { _id: 0, email: "$_id", name: 1 } },
        ]);
    }
}
