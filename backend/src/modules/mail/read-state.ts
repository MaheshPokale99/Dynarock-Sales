import { Types, type QueryFilter } from "mongoose";
import type { ThreadDoc } from "./mail.model.js";

export interface Viewer {
    id: string;
    createdAt: Date;
}

type ReadFields = Pick<ThreadDoc, "unread" | "readBy" | "unreadBy" | "lastInboundAt">;

const includes = (ids: Types.ObjectId[] | undefined, userId: string) =>
    (ids ?? []).some((id) => id.toHexString() === userId);

export function isUnreadFor(thread: ReadFields, viewer: Viewer): boolean {
    if (includes(thread.unreadBy, viewer.id)) return true;
    if (!thread.unread || includes(thread.readBy, viewer.id)) return false;
    return thread.lastInboundAt !== null && thread.lastInboundAt > viewer.createdAt;
}

export function unreadFilter(viewer: Viewer): QueryFilter<ThreadDoc> {
    const user = new Types.ObjectId(viewer.id);
    return {
        $or: [{ unreadBy: user }, { unread: true, readBy: { $ne: user }, lastInboundAt: { $gt: viewer.createdAt } }],
    };
}
