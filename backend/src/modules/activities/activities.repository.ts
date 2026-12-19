import { Types } from "mongoose";
import type { Models } from "../../database/models.js";
import type { ActivityAction, ActivityDoc, ActorType } from "./activity.model.js";

export interface ActivityEntry {
    actor: { type: ActorType; userId?: string | null };
    action: ActivityAction;
    entity?: { type: string; id: string };
    contactId?: string;
    threadId?: string;
    meta?: Record<string, unknown>;
}

const oid = (id: string | null | undefined) => (id ? new Types.ObjectId(id) : null);

// Audit trail of who did what.
export class ActivitiesRepository {
    constructor(private readonly models: Models) {}

    async record(entry: ActivityEntry): Promise<void> {
        await this.models.Activity.create({
            actor: { type: entry.actor.type, userId: oid(entry.actor.userId) },
            action: entry.action,
            entity: entry.entity ? { type: entry.entity.type, id: new Types.ObjectId(entry.entity.id) } : null,
            contactId: oid(entry.contactId),
            threadId: oid(entry.threadId),
            meta: entry.meta ?? {},
        });
    }

    list(query: { userId?: string; actions?: ActivityAction[]; before?: Date; limit: number }): Promise<ActivityDoc[]> {
        return this.models.Activity.find({
            ...(query.userId ? { "actor.userId": new Types.ObjectId(query.userId) } : {}),
            ...(query.actions ? { action: { $in: query.actions } } : {}),
            ...(query.before ? { createdAt: { $lt: query.before } } : {}),
        })
            .sort({ createdAt: -1 })
            .limit(query.limit)
            .lean<ActivityDoc[]>();
    }

    // Timeline: actions on the contact plus everything in their conversations.
    forContact(contactId: Types.ObjectId, threadIds: Types.ObjectId[], limit: number): Promise<ActivityDoc[]> {
        return this.models.Activity.find({ $or: [{ contactId }, { threadId: { $in: threadIds } }] })
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean<ActivityDoc[]>();
    }
}
