import { Types } from "mongoose";
import { MS_PER_DAY } from "../../common/constants.js";
import {
    AppError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from "../../common/errors/app-error.js";
import { isDuplicateKey } from "../../database/database.js";
import type { ActivitiesRepository } from "../activities/activities.repository.js";
import type { ActivityDoc } from "../activities/activity.model.js";
import { nameThreads, toThreadDto, unnamedEmails } from "../mail/mail.dto.js";
import type { Viewer } from "../mail/read-state.js";
import type { MessageDoc } from "../mail/mail.model.js";
import type { MailRepository } from "../mail/mail.repository.js";
import type { OrganizationDoc } from "../organizations/organization.model.js";
import type { WorkspaceService } from "../workspace/workspace.service.js";
import type { OrganizationsRepository } from "../organizations/organizations.repository.js";
import {
    CONTACT_STAGES,
    type ContactDoc,
    type ContactRole,
    type ContactStage,
    type ContactStatus,
} from "./contact.model.js";
import {
    canonicalEmail,
    domainOf,
    OPEN_STAGES,
    type ContactPatch,
    type ContactQuery,
    type ContactsRepository,
} from "./contacts.repository.js";

// Personal email providers: never used to link a contact to a college.
export const FREE_EMAIL_DOMAINS = new Set([
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.in",
    "ymail.com",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "msn.com",
    "rediffmail.com",
    "icloud.com",
    "me.com",
    "aol.com",
    "proton.me",
    "protonmail.com",
    "zoho.com",
]);

const PIPELINE_LIMIT = 50;
const EXPORT_LIMIT = 20_000;
const DUPLICATE_SCAN = 20_000;
const MAX_TAGS = 20;
const SYSTEM_SENDER = /^(mailer-daemon|postmaster)@/i;

const isStale = (c: ContactDoc, before: Date) =>
    c.status === "active" &&
    OPEN_STAGES.includes(c.stage) &&
    (!c.lastContactedAt || c.lastContactedAt < before) &&
    (!c.lastRepliedAt || c.lastRepliedAt < before);

const csvCell = (value: string | null | undefined) => {
    const text = value ?? "";
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
};

const toContactDto = (c: ContactDoc, org: OrganizationDoc | null | undefined, staleBefore: Date) => ({
    id: c._id.toHexString(),
    email: c.email,
    name: c.name,
    role: c.role,
    designation: c.designation,
    phone: c.phone,
    organizationId: c.organizationId?.toHexString() ?? null,
    organization: org ? { id: org._id.toHexString(), name: org.name } : null,
    stage: c.stage,
    lostReason: c.lostReason,
    ownerId: c.ownerId?.toHexString() ?? null,
    status: c.status,
    source: c.source,
    tags: c.tags,
    aliases: c.aliases ?? [],
    stale: isStale(c, staleBefore),
    notes: c.notes,
    lastContactedAt: c.lastContactedAt,
    lastRepliedAt: c.lastRepliedAt,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
});

const toActivityDto = (a: ActivityDoc) => ({
    id: a._id.toHexString(),
    action: a.action,
    actor: { type: a.actor.type, userId: a.actor.userId?.toHexString() ?? null },
    threadId: a.threadId?.toHexString() ?? null,
    meta: a.meta,
    createdAt: a.createdAt,
});

export interface ContactInput {
    email: string;
    name?: string;
    role?: ContactRole;
    designation?: string;
    phone?: string;
    organizationId?: string | null;
    stage?: ContactStage;
    ownerId?: string | null;
    tags?: string[];
    notes?: string;
}

export interface ImportRow {
    email: string;
    name?: string;
    role?: ContactRole;
    designation?: string;
    phone?: string;
    college?: string;
    city?: string;
    tags?: string[];
    notes?: string;
}

export interface BulkChange {
    stage?: ContactStage;
    lostReason?: string;
    ownerId?: string | null;
    status?: ContactStatus;
    addTags?: string[];
}

export interface ContactUpdate extends Omit<Partial<ContactInput>, "email"> {
    lostReason?: string;
    status?: ContactStatus;
}

export type ContactListQuery = Omit<ContactQuery, "staleBefore"> & { stale?: boolean };

const oid = (id: string | null | undefined) => (id ? new Types.ObjectId(id) : null);

interface Deps {
    contacts: ContactsRepository;
    organizations: OrganizationsRepository;
    mail: MailRepository;
    activities: ActivitiesRepository;
    workspace: WorkspaceService;
    now?: () => Date;
}

export class ContactsService {
    constructor(private readonly deps: Deps) {}

    private async orgsFor(contacts: ContactDoc[]) {
        const ids = [...new Set(contacts.flatMap((c) => (c.organizationId ? [c.organizationId.toHexString()] : [])))];
        const orgs = await this.deps.organizations.findByIds(ids.map((id) => new Types.ObjectId(id)));
        return new Map(orgs.map((o) => [o._id.toHexString(), o]));
    }

    async staleBefore(): Promise<Date> {
        const { sales } = await this.deps.workspace.settings();
        return new Date((this.deps.now?.() ?? new Date()).getTime() - sales.staleDays * MS_PER_DAY);
    }

    async dtos(contacts: ContactDoc[]) {
        const [orgs, stale] = await Promise.all([this.orgsFor(contacts), this.staleBefore()]);
        return contacts.map((c) =>
            toContactDto(c, c.organizationId ? orgs.get(c.organizationId.toHexString()) : null, stale),
        );
    }

    private async query({ stale, ...query }: ContactListQuery): Promise<ContactQuery> {
        return { ...query, ...(stale ? { staleBefore: await this.staleBefore() } : {}) };
    }

    async list(input: ContactListQuery) {
        const query = await this.query(input);
        const { items, total } = await this.deps.contacts.list(query);
        return { items: await this.dtos(items), total, page: query.page, pageSize: query.limit };
    }

    async detail(viewer: Viewer, id: string) {
        const contact = await this.require(id);
        const threads = await this.deps.mail.threadsFor({ contactIds: [contact._id] }, 100);
        const activities = await this.deps.activities.forContact(
            contact._id,
            threads.map((t) => t._id),
            100,
        );
        return {
            contact: (await this.dtos([contact]))[0]!,
            threads: nameThreads(
                threads.map((t) => toThreadDto(t, viewer)),
                await this.deps.contacts.namesByEmail(unnamedEmails(threads.flatMap((t) => t.participants))),
            ),
            activities: activities.map(toActivityDto),
        };
    }

    async create(actorId: string, input: ContactInput) {
        let organizationId = oid(input.organizationId);
        if (!organizationId && !FREE_EMAIL_DOMAINS.has(domainOf(input.email))) {
            organizationId = (await this.deps.organizations.findByDomain(domainOf(input.email)))?._id ?? null;
        }
        try {
            const merged = (await this.deps.contacts.findByEmails([input.email]))[0];
            if (merged) {
                throw new ConflictError(`${input.email} is already a contact.`, [
                    merged.email === input.email ? "Search for them in Contacts." : `It belongs to ${merged.email}.`,
                ]);
            }
            const contact = await this.deps.contacts.create({
                email: input.email,
                name: input.name ?? "",
                role: input.role ?? "other",
                designation: input.designation ?? "",
                phone: input.phone ?? "",
                organizationId,
                stage: input.stage ?? "new",
                ownerId: input.ownerId === undefined ? new Types.ObjectId(actorId) : oid(input.ownerId),
                tags: input.tags ?? [],
                notes: input.notes ?? "",
                source: "manual",
                createdBy: new Types.ObjectId(actorId),
            });
            await this.record(actorId, contact._id, "contact.created", { source: "manual" });
            return (await this.dtos([contact]))[0]!;
        } catch (error) {
            if (isDuplicateKey(error)) {
                throw new ConflictError(`${input.email} is already a contact.`, ["Search for them in Contacts."]);
            }
            throw error;
        }
    }

    async update(actor: { id: string; role: "admin" | "sales_rep" }, id: string, input: ContactUpdate) {
        const actorId = actor.id;
        const contact = await this.require(id);
        // Making an opted-out or bounced contact emailable again is an admin decision.
        if (input.status && input.status !== contact.status && contact.status !== "active" && actor.role !== "admin") {
            throw new ForbiddenError("Only an admin can change the status of a contact who opted out or bounced.");
        }
        if (input.stage === "lost" && contact.stage !== "lost" && !input.lostReason?.trim() && !contact.lostReason) {
            throw new ValidationError("Add a reason when marking a contact as lost", [
                { path: "lostReason", message: "is required when the stage is Lost" },
            ]);
        }
        const patch: ContactPatch = {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.role !== undefined ? { role: input.role } : {}),
            ...(input.designation !== undefined ? { designation: input.designation } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
            ...(input.organizationId !== undefined ? { organizationId: oid(input.organizationId) } : {}),
            ...(input.stage !== undefined ? { stage: input.stage } : {}),
            ...(input.lostReason !== undefined ? { lostReason: input.lostReason } : {}),
            ...(input.ownerId !== undefined ? { ownerId: oid(input.ownerId) } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.tags !== undefined ? { tags: input.tags } : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
        };
        const updated = await this.deps.contacts.update(contact._id, patch);
        if (!updated) throw new NotFoundError("Contact not found");

        if (input.stage && input.stage !== contact.stage) {
            await this.record(actorId, contact._id, "contact.stage_changed", {
                from: contact.stage,
                to: input.stage,
                ...(input.stage === "lost" ? { reason: input.lostReason ?? contact.lostReason } : {}),
            });
        }
        const changed = Object.keys(patch).filter((k) => k !== "stage" && k !== "lostReason");
        if (changed.length > 0) await this.record(actorId, contact._id, "contact.updated", { fields: changed });
        if (input.organizationId)
            await this.deps.mail.setOrganizationForContacts([contact._id], new Types.ObjectId(input.organizationId));
        return (await this.dtos([updated]))[0]!;
    }

    tags() {
        return this.deps.contacts.tags();
    }

    async note(actorId: string, id: string, text: string) {
        const contact = await this.require(id);
        await this.record(actorId, contact._id, "contact.note", { text });
        return { ok: true };
    }

    async bulkUpdate(actor: { id: string; role: "admin" | "sales_rep" }, ids: string[], change: BulkChange) {
        const { addTags = [], ...patch } = change;
        let updated = 0;
        const errors: string[] = [];
        for (const contact of await this.deps.contacts.findByIds(
            [...new Set(ids)].map((id) => new Types.ObjectId(id)),
        )) {
            const tags = addTags.length ? [...new Set([...contact.tags, ...addTags])].slice(0, MAX_TAGS) : undefined;
            try {
                await this.update(actor, contact._id.toHexString(), { ...patch, ...(tags ? { tags } : {}) });
                updated++;
            } catch (error) {
                if (!(error instanceof AppError)) throw error;
                errors.push(`${contact.name || contact.email}: ${error.message}`);
            }
        }
        return { updated, errors };
    }

    async remove(actorId: string, id: string) {
        const contact = await this.require(id);
        if (await this.deps.contacts.hasConversations(contact._id)) {
            throw new ConflictError("This contact has conversations, so it can't be deleted.", [
                "Set their email status to Do not contact instead. The history stays available to the team.",
            ]);
        }
        await this.deps.contacts.remove(contact._id);
        await this.record(actorId, contact._id, "contact.deleted", { email: contact.email, name: contact.name });
    }

    async exportCsv(input: Omit<ContactListQuery, "page" | "limit">): Promise<string> {
        const query = await this.query({ ...input, page: 1, limit: EXPORT_LIMIT });
        const contacts = await this.dtos((await this.deps.contacts.list(query)).items);
        const columns = [
            "Email",
            "Name",
            "Role",
            "Designation",
            "Phone",
            "College",
            "Stage",
            "Status",
            "Tags",
            "Last contacted",
            "Last replied",
            "Notes",
        ];
        const rows = contacts.map((c) => [
            c.email,
            c.name,
            c.role,
            c.designation,
            c.phone,
            c.organization?.name,
            c.stage,
            c.status,
            c.tags.join("; "),
            c.lastContactedAt?.toISOString(),
            c.lastRepliedAt?.toISOString(),
            c.notes,
        ]);
        return `\uFEFF${[columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
    }

    async importRows(
        actorId: string,
        rows: ImportRow[],
        options: { updateExisting: boolean; createColleges: boolean },
    ) {
        const result = { created: 0, updated: 0, skipped: 0, collegesCreated: 0, errors: [] as string[] };
        const colleges = new Map<string, Types.ObjectId | null>();
        const collegeFor = async (row: ImportRow): Promise<Types.ObjectId | null> => {
            const name = row.college?.trim();
            const domain = domainOf(row.email);
            const own = FREE_EMAIL_DOMAINS.has(domain) ? null : domain;
            const key = (name || own || "").toLowerCase();
            if (!key) return null;
            if (colleges.has(key)) return colleges.get(key) ?? null;
            let found = name ? await this.deps.organizations.findByName(name) : null;
            found ??= own ? await this.deps.organizations.findByDomain(own) : null;
            if (!found && name && options.createColleges) {
                found = await this.deps.organizations.create({ name, domain: own, city: row.city ?? "" }, actorId);
                result.collegesCreated++;
            }
            colleges.set(key, found?._id ?? null);
            return found?._id ?? null;
        };

        const seen = new Set<string>();
        for (const row of rows) {
            if (seen.has(row.email)) {
                result.skipped++;
                continue;
            }
            seen.add(row.email);
            try {
                const existing = (await this.deps.contacts.findByEmails([row.email]))[0];
                if (existing && !options.updateExisting) {
                    result.skipped++;
                    continue;
                }
                const organizationId = await collegeFor(row);
                if (existing) {
                    const patch: ContactPatch = {
                        ...(!existing.name && row.name ? { name: row.name } : {}),
                        ...(existing.role === "other" && row.role ? { role: row.role } : {}),
                        ...(!existing.designation && row.designation ? { designation: row.designation } : {}),
                        ...(!existing.phone && row.phone ? { phone: row.phone } : {}),
                        ...(!existing.notes && row.notes ? { notes: row.notes } : {}),
                        ...(!existing.organizationId && organizationId ? { organizationId } : {}),
                        ...(row.tags?.some((t) => !existing.tags.includes(t))
                            ? { tags: [...new Set([...existing.tags, ...row.tags])].slice(0, MAX_TAGS) }
                            : {}),
                    };
                    if (Object.keys(patch).length === 0) {
                        result.skipped++;
                        continue;
                    }
                    await this.deps.contacts.update(existing._id, patch);
                    result.updated++;
                    continue;
                }
                await this.deps.contacts.create({
                    email: row.email,
                    name: row.name ?? "",
                    role: row.role ?? "other",
                    designation: row.designation ?? "",
                    phone: row.phone ?? "",
                    organizationId,
                    ownerId: new Types.ObjectId(actorId),
                    tags: row.tags ?? [],
                    notes: row.notes ?? "",
                    source: "import",
                    createdBy: new Types.ObjectId(actorId),
                });
                result.created++;
            } catch (error) {
                if (!isDuplicateKey(error)) throw error;
                result.errors.push(`${row.email}: couldn't be saved because it clashes with an existing record.`);
            }
        }
        await this.deps.activities.record({
            actor: { type: "user", userId: actorId },
            action: "contact.imported",
            meta: { created: result.created, updated: result.updated, skipped: result.skipped },
        });
        return result;
    }

    async duplicates() {
        const contacts = await this.deps.contacts.forDuplicates(DUPLICATE_SCAN);
        const groups = new Map<string, { reason: string; ids: Set<string> }>();
        const add = (key: string, reason: string, id: string) => {
            const group = groups.get(key) ?? { reason, ids: new Set<string>() };
            group.ids.add(id);
            groups.set(key, group);
        };
        for (const c of contacts) {
            const id = c._id.toHexString();
            add(`e:${canonicalEmail(c.email)}`, "Same address with a +tag", id);
            const phone = c.phone.replace(/\D/g, "").slice(-10);
            if (phone.length === 10) add(`p:${phone}`, "Same phone number", id);
            const name = c.name
                .toLowerCase()
                .replace(/[^\p{L}\p{N}]+/gu, " ")
                .trim();
            if (name.includes(" ") && c.organizationId)
                add(`n:${name}:${c.organizationId.toHexString()}`, "Same name at the same college", id);
        }
        const unique = new Map<string, { reason: string; ids: string[] }>();
        for (const g of groups.values()) {
            if (g.ids.size < 2) continue;
            const ids = [...g.ids];
            const key = [...ids].sort().join();
            if (!unique.has(key)) unique.set(key, { reason: g.reason, ids });
        }
        const page = [...unique.values()].slice(0, 50);
        const docs = await this.deps.contacts.findByIds(page.flatMap((g) => g.ids).map((id) => new Types.ObjectId(id)));
        const byId = new Map((await this.dtos(docs)).map((c) => [c.id, c]));
        return {
            total: unique.size,
            groups: page.map((g) => ({
                reason: g.reason,
                contacts: g.ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])),
            })),
        };
    }

    async merge(actorId: string, keepId: string, mergeId: string) {
        if (keepId === mergeId) throw new ValidationError("Pick two different contacts");
        const [keep, other] = await Promise.all([this.require(keepId), this.require(mergeId)]);
        const latest = (a: Date | null, b: Date | null) => (a && b ? (a > b ? a : b) : (a ?? b));
        await this.deps.contacts.moveReferences(other._id, keep._id);
        await this.deps.contacts.remove(other._id);
        const updated = await this.deps.contacts.update(keep._id, {
            name: keep.name || other.name,
            designation: keep.designation || other.designation,
            phone: keep.phone || other.phone,
            role: keep.role === "other" ? other.role : keep.role,
            organizationId: keep.organizationId ?? other.organizationId,
            ownerId: keep.ownerId ?? other.ownerId,
            status: keep.status !== "active" ? keep.status : other.status,
            tags: [...new Set([...keep.tags, ...other.tags])].slice(0, MAX_TAGS),
            notes: [keep.notes, other.notes].filter(Boolean).join("\n\n"),
            aliases: [...new Set([...(keep.aliases ?? []), other.email, ...(other.aliases ?? [])])],
            lastContactedAt: latest(keep.lastContactedAt, other.lastContactedAt),
            lastRepliedAt: latest(keep.lastRepliedAt, other.lastRepliedAt),
        });
        await this.record(actorId, keep._id, "contact.merged", { email: other.email });
        return (await this.dtos([updated!]))[0]!;
    }

    async pipeline(query: { q?: string; ownerId?: string }) {
        const stages = await Promise.all(
            CONTACT_STAGES.map(async (stage) => {
                const [contacts, total] = await this.deps.contacts.byStage(query, stage, PIPELINE_LIMIT);
                return { stage, total, contacts };
            }),
        );
        const dtos = new Map((await this.dtos(stages.flatMap((s) => s.contacts))).map((c) => [c.id, c]));
        return {
            stages: stages.map((s) => ({
                stage: s.stage,
                total: s.total,
                contacts: s.contacts.map((c) => dtos.get(c._id.toHexString())!),
            })),
        };
    }

    // Recipients we must not email (unsubscribed, bounced, do not contact).
    async blockedRecipients(emails: string[]): Promise<ContactDoc[]> {
        if (emails.length === 0) return [];
        return (await this.deps.contacts.findByCanonicalEmails(emails)).filter((c) => c.status !== "active");
    }

    async suggest(q: string, limit: number) {
        return (await this.deps.contacts.suggest(q, limit)).map(({ email, name }) => ({ email, name }));
    }

    namesByEmail(emails: string[]) {
        return this.deps.contacts.namesByEmail(emails);
    }

    async forThread(contactIds: Types.ObjectId[]) {
        return this.dtos(await this.deps.contacts.findByIds(contactIds));
    }

    // Called for every saved message: creates/links contacts and moves stages forward.
    async linkMessage(mailboxEmail: string, threadId: Types.ObjectId, m: MessageDoc, isNew: boolean): Promise<void> {
        const people = new Map<string, string>();
        for (const a of [m.from, ...m.to, ...m.cc, ...m.bcc]) {
            if (a.email === mailboxEmail || !a.email.includes("@") || SYSTEM_SENDER.test(a.email)) continue;
            if (!people.has(a.email)) people.set(a.email, a.name);
        }
        const orgCache = new Map<string, OrganizationDoc | null>();
        const orgFor = async (domain: string) => {
            if (FREE_EMAIL_DOMAINS.has(domain)) return null;
            if (!orgCache.has(domain)) orgCache.set(domain, await this.deps.organizations.findByDomain(domain));
            return orgCache.get(domain) ?? null;
        };

        const linked: ContactDoc[] = [];
        for (const [email, name] of people) {
            const org = await orgFor(domainOf(email));
            const { contact, created } = await this.deps.contacts.ensure(email, {
                name,
                source: m.direction === "outbound" ? "compose" : "inbound",
                organizationId: org?._id ?? null,
                ownerId: m.sentByUserId,
                createdBy: m.sentByUserId,
            });
            linked.push(contact);

            const fill: ContactPatch = {};
            if (!contact.name && name) fill.name = name;
            if (!contact.organizationId && org) fill.organizationId = org._id;
            if (!contact.ownerId && m.sentByUserId) fill.ownerId = m.sentByUserId;
            if (Object.keys(fill).length) await this.deps.contacts.update(contact._id, fill);
            if (created) {
                await this.record(m.sentByUserId?.toHexString() ?? null, contact._id, "contact.created", {
                    source: m.direction === "outbound" ? "compose" : "inbound",
                });
            }
            if (!isNew) continue;

            if (m.direction === "outbound") {
                await this.deps.contacts.bumpDate(contact._id, "lastContactedAt", m.sentAt);
                await this.advance(contact._id, ["new"], "contacted");
            } else if (email === m.from.email && !m.isAutoReply) {
                await this.deps.contacts.bumpDate(contact._id, "lastRepliedAt", m.sentAt);
                await this.advance(contact._id, ["new", "contacted"], "replied");
                await this.deps.activities.record({
                    actor: { type: "system" },
                    action: "email.received",
                    contactId: contact._id.toHexString(),
                    threadId: threadId.toHexString(),
                    entity: { type: "message", id: m._id.toHexString() },
                });
            }
        }
        const orgId = linked.find((c) => c.organizationId)?.organizationId ?? null;
        await this.deps.mail.linkThread(
            threadId,
            linked.map((c) => c._id),
            orgId,
        );
    }

    // Links conversations that existed before contacts did.
    async backfill(mailboxEmail: string): Promise<number> {
        const threads = await this.deps.mail.threadsWithoutContacts();
        for (const t of threads) {
            for (const m of await this.deps.mail.messagesOf(t._id))
                await this.linkMessage(mailboxEmail, t._id, m, true);
        }
        return threads.length;
    }

    private async advance(id: Types.ObjectId, from: ContactStage[], to: ContactStage) {
        const current = (await this.deps.contacts.findById(id.toHexString()))?.stage;
        if (current && from.includes(current) && (await this.deps.contacts.advanceStage(id, from, to))) {
            await this.record(null, id, "contact.stage_changed", { from: current, to, automatic: true });
        }
    }

    private async require(id: string) {
        const contact = await this.deps.contacts.findById(id);
        if (!contact) throw new NotFoundError("Contact not found");
        return contact;
    }

    private record(
        actorId: string | null,
        contactId: Types.ObjectId,
        action: ActivityDoc["action"],
        meta: Record<string, unknown>,
    ) {
        return this.deps.activities.record({
            actor: actorId ? { type: "user", userId: actorId } : { type: "system" },
            action,
            contactId: contactId.toHexString(),
            entity: { type: "contact", id: contactId.toHexString() },
            meta,
        });
    }
}
