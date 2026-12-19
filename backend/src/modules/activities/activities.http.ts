import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseQuery } from "../../common/http/request.js";
import { objectId } from "../../common/http/schemas.js";
import { requireRole } from "../auth/auth.middleware.js";
import type { ActivitiesRepository } from "./activities.repository.js";
import { ACTIVITY_ACTIONS } from "./activity.model.js";

const PAGE = 50;
const AREAS = [
    "user",
    "mailbox",
    "email",
    "contact",
    "organization",
    "followup",
    "ai",
    "workspace",
    "reminder",
] as const;
const PREFIXES: Partial<Record<(typeof AREAS)[number], string[]>> = {
    user: ["user.", "auth."],
    workspace: ["workspace.", "automation."],
};

const listQuery = z.object({
    userId: objectId.optional(),
    area: z.enum(AREAS).optional(),
    before: z.iso
        .datetime()
        .transform((v) => new Date(v))
        .optional(),
});

export class ActivitiesController {
    constructor(private readonly activities: ActivitiesRepository) {}

    list = async (c: Context<AppEnv>) => {
        const { area, ...query } = parseQuery(c, listQuery);
        const prefixes = area ? (PREFIXES[area] ?? [`${area}.`]) : null;
        const docs = await this.activities.list({
            ...query,
            actions: prefixes ? ACTIVITY_ACTIONS.filter((a) => prefixes.some((p) => a.startsWith(p))) : undefined,
            limit: PAGE + 1,
        });
        const page = docs.slice(0, PAGE);
        return c.json({
            items: page.map((a) => ({
                id: a._id.toHexString(),
                action: a.action,
                actor: { type: a.actor.type, userId: a.actor.userId?.toHexString() ?? null },
                contactId: a.contactId?.toHexString() ?? null,
                threadId: a.threadId?.toHexString() ?? null,
                meta: a.meta,
                createdAt: a.createdAt,
            })),
            nextBefore: docs.length > PAGE ? (page.at(-1)?.createdAt.toISOString() ?? null) : null,
        });
    };
}

export const createActivitiesRoutes = (controller: ActivitiesController) =>
    new Hono<AppEnv>().get("/", requireRole("admin"), controller.list);
