import { Types } from "mongoose";
import type { Models } from "../../database/models.js";
import type { SessionDoc } from "./auth.model.js";

interface NewSession {
    userId: string;
    tokenHash: string;
    userAgent: string;
    ip: string;
    expiresAt: Date;
}

export class SessionsRepository {
    constructor(private readonly models: Models) {}

    async create(input: NewSession): Promise<void> {
        await this.models.Session.create({ ...input, userId: new Types.ObjectId(input.userId) });
    }

    // TTL cleanup is lazy, so expiry is checked here too.
    findActive(tokenHash: string, now: Date): Promise<SessionDoc | null> {
        return this.models.Session.findOne({ tokenHash, expiresAt: { $gt: now } }).lean<SessionDoc>();
    }

    async extend(id: Types.ObjectId, expiresAt: Date): Promise<void> {
        await this.models.Session.updateOne({ _id: id }, { $set: { expiresAt } });
    }

    listFor(userId: string, now: Date): Promise<SessionDoc[]> {
        return this.models.Session.find({ userId: new Types.ObjectId(userId), expiresAt: { $gt: now } })
            .sort({ updatedAt: -1 })
            .limit(50)
            .lean<SessionDoc[]>();
    }

    async deleteOwn(id: string, userId: string): Promise<boolean> {
        const r = await this.models.Session.deleteOne({ _id: id, userId: new Types.ObjectId(userId) });
        return r.deletedCount === 1;
    }

    async deleteByHash(tokenHash: string): Promise<void> {
        await this.models.Session.deleteOne({ tokenHash });
    }

    async deleteForUser(userId: string, keepTokenHash?: string): Promise<void> {
        await this.models.Session.deleteMany({
            userId: new Types.ObjectId(userId),
            ...(keepTokenHash ? { tokenHash: { $ne: keepTokenHash } } : {}),
        });
    }
}
