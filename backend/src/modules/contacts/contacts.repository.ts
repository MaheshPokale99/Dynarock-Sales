import { Types, type QueryFilter } from "mongoose";
import type { Models } from "../../database/models.js";
import type { ContactDoc, ContactRole, ContactStage, ContactStatus } from "./contact.model.js";

export interface ContactQuery {
    q?: string;
    stage?: ContactStage;
    status?: ContactStatus;
    organizationId?: string;
    ownerId?: string;
    role?: ContactRole;
    tag?: string;
    staleBefore?: Date;
    sort?: ContactSort;
    page: number;
    limit: number;
}

export const CONTACT_SORTS = ["updated", "name", "created", "contacted", "replied"] as const;
export type ContactSort = (typeof CONTACT_SORTS)[number];

const SORTS: Record<ContactSort, Record<string, 1 | -1>> = {
    updated: { updatedAt: -1, _id: -1 },
    name: { name: 1, email: 1 },
    created: { createdAt: -1, _id: -1 },
    contacted: { lastContactedAt: -1, _id: -1 },
    replied: { lastRepliedAt: -1, _id: -1 },
};
export const OPEN_STAGES: ContactStage[] = [
    "contacted",
    "replied",
    "demo_scheduled",
    "demo_done",
    "proposal",
    "negotiation",
];

export type ContactPatch = Partial<Omit<ContactDoc, "_id" | "email" | "domain" | "createdAt" | "updatedAt">>;

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const domainOf = (email: string) => email.split("@")[1]?.toLowerCase() ?? "";
// "Name+tag@x.com" -> "name@x.com"
export const canonicalEmail = (email: string) => email.toLowerCase().replace(/\+[^@]*@/, "@");

export class ContactsRepository {
    constructor(private readonly models: Models) {}

    findById(id: string): Promise<ContactDoc | null> {
        if (!Types.ObjectId.isValid(id)) return Promise.resolve(null);
        return this.models.Contact.findById(id).lean<ContactDoc>();
    }

    findByEmails(emails: string[]): Promise<ContactDoc[]> {
        const lower = emails.map((e) => e.toLowerCase());
        return this.models.Contact.find({ $or: [{ email: { $in: lower } }, { aliases: { $in: lower } }] }).lean<
            ContactDoc[]
        >();
    }

    // Matches each address with or without a +tag, so "a+x@d" and "a@d" find each other.
    findByCanonicalEmails(emails: string[]): Promise<ContactDoc[]> {
        const patterns = [...new Set(emails.map(canonicalEmail))].map((e) => {
            const [local, domain] = e.split("@");
            return new RegExp(`^${escapeRegex(local ?? "")}(\\+[^@]*)?@${escapeRegex(domain ?? "")}$`);
        });
        if (patterns.length === 0) return Promise.resolve([]);
        return this.models.Contact.find({
            $or: [{ email: { $in: patterns } }, { aliases: { $in: patterns } }],
        }).lean<ContactDoc[]>();
    }

    findByIds(ids: Types.ObjectId[]): Promise<ContactDoc[]> {
        return this.models.Contact.find({ _id: { $in: ids } }).lean<ContactDoc[]>();
    }

    private filter(query: Omit<ContactQuery, "page" | "limit">): QueryFilter<ContactDoc> {
        const filter: QueryFilter<ContactDoc> = {};
        if (query.stage) filter.stage = query.stage;
        if (query.status) filter.status = query.status;
        if (query.organizationId) filter.organizationId = new Types.ObjectId(query.organizationId);
        if (query.ownerId) filter.ownerId = new Types.ObjectId(query.ownerId);
        if (query.role) filter.role = query.role;
        if (query.tag) filter.tags = query.tag;
        if (query.staleBefore) {
            filter.status = "active";
            if (!query.stage) filter.stage = { $in: OPEN_STAGES };
            filter.$and = (["lastContactedAt", "lastRepliedAt"] as const).map((field) => ({
                $or: [{ [field]: null }, { [field]: { $lt: query.staleBefore } }],
            }));
        }
        if (query.q) {
            const rx = new RegExp(escapeRegex(query.q), "i");
            filter.$or = [{ name: rx }, { email: rx }, { designation: rx }, { phone: rx }];
        }
        return filter;
    }

    async list(query: ContactQuery): Promise<{ items: ContactDoc[]; total: number }> {
        const filter = this.filter(query);
        const [items, total] = await Promise.all([
            this.models.Contact.find(filter)
                .sort(SORTS[query.sort ?? "updated"])
                .collation({ locale: "en" })
                .skip((query.page - 1) * query.limit)
                .limit(query.limit)
                .lean<ContactDoc[]>(),
            this.models.Contact.countDocuments(filter),
        ]);
        return { items, total };
    }

    byStage(query: Omit<ContactQuery, "page" | "limit" | "stage">, stage: ContactStage, limit: number) {
        return Promise.all([
            this.models.Contact.find({ ...this.filter(query), stage })
                .sort({ updatedAt: -1 })
                .limit(limit)
                .lean<ContactDoc[]>(),
            this.models.Contact.countDocuments({ ...this.filter(query), stage }),
        ]);
    }

    suggest(q: string, limit: number): Promise<Pick<ContactDoc, "email" | "name">[]> {
        const rx = new RegExp(escapeRegex(q), "i");
        return this.models.Contact.find({ status: "active", $or: [{ name: rx }, { email: rx }] })
            .sort({ lastContactedAt: -1, updatedAt: -1 })
            .limit(limit)
            .select("email name")
            .lean<Pick<ContactDoc, "email" | "name">[]>();
    }

    async namesByEmail(emails: string[]): Promise<Map<string, string>> {
        const unique = [...new Set(emails)];
        if (unique.length === 0) return new Map();
        const rows = await this.models.Contact.find({ email: { $in: unique }, name: { $ne: "" } })
            .select("email name")
            .lean<Pick<ContactDoc, "email" | "name">[]>();
        return new Map(rows.map((r) => [r.email, r.name]));
    }

    async create(doc: Partial<ContactDoc> & { email: string }): Promise<ContactDoc> {
        const created = await this.models.Contact.create({ ...doc, domain: domainOf(doc.email) });
        return created.toObject<ContactDoc>();
    }

    // Creates the contact on first sight; returns whether it was new.
    async ensure(email: string, onInsert: Partial<ContactDoc>): Promise<{ contact: ContactDoc; created: boolean }> {
        const merged = await this.models.Contact.findOne({ aliases: email }).lean<ContactDoc>();
        if (merged) return { contact: merged, created: false };
        const result = (await this.models.Contact.findOneAndUpdate(
            { email },
            { $setOnInsert: { ...onInsert, email, domain: domainOf(email) } },
            { upsert: true, returnDocument: "after", includeResultMetadata: true },
        ).lean()) as unknown as { value: ContactDoc; lastErrorObject?: { updatedExisting?: boolean } };
        return { contact: result.value, created: !result.lastErrorObject?.updatedExisting };
    }

    update(id: Types.ObjectId | string, patch: ContactPatch): Promise<ContactDoc | null> {
        return this.models.Contact.findByIdAndUpdate(
            id,
            { $set: patch },
            { returnDocument: "after" },
        ).lean<ContactDoc>();
    }

    // Only moves the date forward (sync may see messages out of order).
    async bumpDate(id: Types.ObjectId, field: "lastContactedAt" | "lastRepliedAt", at: Date): Promise<void> {
        await this.models.Contact.updateOne(
            { _id: id, $or: [{ [field]: null }, { [field]: { $lt: at } }] },
            { $set: { [field]: at } },
        );
    }

    // Atomic stage move, only if the contact is still in one of `from`.
    async advanceStage(id: Types.ObjectId, from: ContactStage[], to: ContactStage): Promise<boolean> {
        const r = await this.models.Contact.updateOne({ _id: id, stage: { $in: from } }, { $set: { stage: to } });
        return r.modifiedCount === 1;
    }

    async linkDomain(domain: string, organizationId: Types.ObjectId): Promise<number> {
        const r = await this.models.Contact.updateMany({ domain, organizationId: null }, { $set: { organizationId } });
        return r.modifiedCount;
    }

    async countByOrganization(ids: Types.ObjectId[]): Promise<Map<string, number>> {
        const rows = await this.models.Contact.aggregate<{ _id: Types.ObjectId; n: number }>([
            { $match: { organizationId: { $in: ids } } },
            { $group: { _id: "$organizationId", n: { $sum: 1 } } },
        ]);
        return new Map(rows.map((r) => [r._id.toHexString(), r.n]));
    }

    tags(): Promise<string[]> {
        return this.models.Contact.distinct("tags");
    }

    async hasConversations(id: Types.ObjectId): Promise<boolean> {
        return (await this.models.Thread.exists({ contactIds: id })) !== null;
    }

    async remove(id: Types.ObjectId): Promise<void> {
        await Promise.all([
            this.models.Contact.deleteOne({ _id: id }),
            this.models.Reminder.deleteMany({ contactId: id }),
        ]);
    }

    forDuplicates(limit: number) {
        return this.models.Contact.find()
            .select("name email phone organizationId")
            .sort({ createdAt: 1 })
            .limit(limit)
            .lean<Pick<ContactDoc, "_id" | "name" | "email" | "phone" | "organizationId">[]>();
    }

    async moveReferences(from: Types.ObjectId, to: Types.ObjectId): Promise<void> {
        for (const model of [this.models.Thread, this.models.Suggestion] as unknown as Models["Thread"][]) {
            await model.updateMany({ contactIds: from }, { $addToSet: { contactIds: to } });
            await model.updateMany({ contactIds: from }, { $pull: { contactIds: from } });
        }
        await Promise.all([
            this.models.Activity.updateMany({ contactId: from }, { $set: { contactId: to } }),
            this.models.Reminder.updateMany({ contactId: from }, { $set: { contactId: to } }),
            this.models.Enrollment.updateMany({ contactId: from }, { $set: { contactId: to } }),
        ]);
    }

    async lastContactedByOrganization(ids: Types.ObjectId[]): Promise<Map<string, Date | null>> {
        const rows = await this.models.Contact.aggregate<{ _id: Types.ObjectId; at: Date | null }>([
            { $match: { organizationId: { $in: ids } } },
            { $group: { _id: "$organizationId", at: { $max: "$lastContactedAt" } } },
        ]);
        return new Map(rows.map((r) => [r._id.toHexString(), r.at]));
    }

    async stageCounts(): Promise<Record<string, number>> {
        const rows = await this.models.Contact.aggregate<{ _id: string; n: number }>([
            { $group: { _id: "$stage", n: { $sum: 1 } } },
        ]);
        return Object.fromEntries(rows.map((r) => [r._id, r.n]));
    }
}
