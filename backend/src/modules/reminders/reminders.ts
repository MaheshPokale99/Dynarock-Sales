import { Hono, type Context } from "hono";
import { Schema, Types } from "mongoose";
import { z } from "zod";
import { ForbiddenError, NotFoundError } from "../../common/errors/app-error.js";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseBody, parseParams, parseQuery } from "../../common/http/request.js";
import { idParams, objectId } from "../../common/http/schemas.js";
import type { Models } from "../../database/models.js";
import type { ActivitiesRepository } from "../activities/activities.repository.js";
import { currentAuth, requireAuth } from "../auth/auth.middleware.js";
import type { ContactDoc } from "../contacts/contact.model.js";
import type { User } from "../users/users.types.js";

export interface ReminderDoc {
    _id: Types.ObjectId;
    title: string;
    dueAt: Date;
    userId: Types.ObjectId;
    contactId: Types.ObjectId | null;
    threadId: Types.ObjectId | null;
    doneAt: Date | null;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export const reminderSchema = new Schema<ReminderDoc>(
    {
        title: { type: String, required: true, trim: true },
        dueAt: { type: Date, required: true },
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        contactId: { type: Schema.Types.ObjectId, ref: "Contact", default: null },
        threadId: { type: Schema.Types.ObjectId, ref: "Thread", default: null },
        doneAt: { type: Date, default: null },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    },
    { timestamps: true },
);
reminderSchema.index({ userId: 1, doneAt: 1, dueAt: 1 });
reminderSchema.index({ contactId: 1, doneAt: 1, dueAt: 1 });

const isoDate = z.iso.datetime({ offset: true }).transform((v) => new Date(v));
const createBody = z.object({
    title: z.string().trim().min(1, "is required").max(200),
    dueAt: isoDate,
    userId: objectId.optional(),
    contactId: objectId.nullable().default(null),
    threadId: objectId.nullable().default(null),
});
const updateBody = z
    .object({ title: z.string().trim().min(1).max(200), dueAt: isoDate, done: z.boolean(), userId: objectId })
    .partial()
    .refine((b) => Object.keys(b).length > 0, "Nothing to update");
const listQuery = z.object({
    scope: z.enum(["mine", "all"]).default("mine"),
    contactId: objectId.optional(),
    done: z.enum(["true", "false"]).default("false"),
});

export class RemindersService {
    constructor(
        private readonly models: Models,
        private readonly activities: ActivitiesRepository,
        private readonly now: () => Date = () => new Date(),
    ) {}

    private async dtos(docs: ReminderDoc[]) {
        const contacts = await this.models.Contact.find({
            _id: { $in: docs.flatMap((d) => (d.contactId ? [d.contactId] : [])) },
        })
            .select("name email")
            .lean<Pick<ContactDoc, "_id" | "name" | "email">[]>();
        const byId = new Map(contacts.map((c) => [c._id.toHexString(), c]));
        return docs.map((d) => {
            const contact = d.contactId ? byId.get(d.contactId.toHexString()) : undefined;
            return {
                id: d._id.toHexString(),
                title: d.title,
                dueAt: d.dueAt,
                overdue: !d.doneAt && d.dueAt < this.now(),
                doneAt: d.doneAt,
                userId: d.userId.toHexString(),
                contact: contact ? { id: d.contactId!.toHexString(), name: contact.name || contact.email } : null,
                threadId: d.threadId?.toHexString() ?? null,
            };
        });
    }

    async list(user: User, query: z.infer<typeof listQuery>) {
        const docs = await this.models.Reminder.find({
            ...(query.scope === "mine" && !query.contactId ? { userId: new Types.ObjectId(user.id) } : {}),
            ...(query.contactId ? { contactId: new Types.ObjectId(query.contactId) } : {}),
            doneAt: query.done === "true" ? { $ne: null } : null,
        })
            .sort(query.done === "true" ? { doneAt: -1 } : { dueAt: 1 })
            .limit(200)
            .lean<ReminderDoc[]>();
        return this.dtos(docs);
    }

    async create(user: User, input: z.infer<typeof createBody>) {
        const doc = await this.models.Reminder.create({
            title: input.title,
            dueAt: input.dueAt,
            userId: new Types.ObjectId(input.userId ?? user.id),
            contactId: input.contactId ? new Types.ObjectId(input.contactId) : null,
            threadId: input.threadId ? new Types.ObjectId(input.threadId) : null,
            createdBy: new Types.ObjectId(user.id),
        });
        await this.activities.record({
            actor: { type: "user", userId: user.id },
            action: "reminder.created",
            contactId: input.contactId ?? undefined,
            threadId: input.threadId ?? undefined,
            meta: { title: input.title, dueAt: input.dueAt },
        });
        return (await this.dtos([doc.toObject<ReminderDoc>()]))[0]!;
    }

    private async requireOwn(user: User, id: string) {
        const doc = await this.models.Reminder.findById(id).lean<ReminderDoc>();
        if (!doc) throw new NotFoundError("Reminder not found");
        const mine = [doc.userId.toHexString(), doc.createdBy.toHexString()].includes(user.id);
        if (!mine && user.role !== "admin") throw new ForbiddenError("Only its owner or an admin can change this");
        return doc;
    }

    async update(user: User, id: string, input: z.infer<typeof updateBody>) {
        const current = await this.requireOwn(user, id);
        const { done, userId, ...rest } = input;
        const doc = await this.models.Reminder.findByIdAndUpdate(
            id,
            {
                $set: {
                    ...rest,
                    ...(userId ? { userId: new Types.ObjectId(userId) } : {}),
                    ...(done === undefined ? {} : { doneAt: done ? this.now() : null }),
                },
            },
            { returnDocument: "after" },
        ).lean<ReminderDoc>();
        if (done && !current.doneAt) {
            await this.activities.record({
                actor: { type: "user", userId: user.id },
                action: "reminder.completed",
                contactId: current.contactId?.toHexString(),
                threadId: current.threadId?.toHexString(),
                meta: { title: current.title },
            });
        }
        return (await this.dtos([doc!]))[0]!;
    }

    async remove(user: User, id: string) {
        await this.requireOwn(user, id);
        await this.models.Reminder.deleteOne({ _id: id });
    }
}

export class RemindersController {
    constructor(private readonly service: RemindersService) {}

    list = async (c: Context<AppEnv>) => c.json(await this.service.list(currentAuth(c).user, parseQuery(c, listQuery)));

    create = async (c: Context<AppEnv>) =>
        c.json(await this.service.create(currentAuth(c).user, await parseBody(c, createBody)), 201);

    update = async (c: Context<AppEnv>) => {
        const { id } = parseParams(c, idParams);
        return c.json(await this.service.update(currentAuth(c).user, id, await parseBody(c, updateBody)));
    };

    remove = async (c: Context<AppEnv>) => {
        await this.service.remove(currentAuth(c).user, parseParams(c, idParams).id);
        return c.json({ ok: true });
    };
}

export const createRemindersRoutes = (controller: RemindersController) =>
    new Hono<AppEnv>()
        .get("/", requireAuth, controller.list)
        .post("/", requireAuth, controller.create)
        .patch("/:id", requireAuth, controller.update)
        .delete("/:id", requireAuth, controller.remove);
