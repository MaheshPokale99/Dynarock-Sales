import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseBody, parseParams, parseQuery } from "../../common/http/request.js";
import { emailAddress, idParams, objectId } from "../../common/http/schemas.js";
import { currentAuth, requireAuth, requireRole } from "../auth/auth.middleware.js";
import { CONTACT_ROLES, CONTACT_STAGES, CONTACT_STATUSES } from "./contact.model.js";
import { CONTACT_SORTS } from "./contacts.repository.js";
import type { ContactsService } from "./contacts.service.js";

const text = (max: number) => z.string().trim().max(max);
const tags = z.array(text(40).min(1)).max(20);

const createBody = z.object({
    email: emailAddress,
    name: text(120).optional(),
    role: z.enum(CONTACT_ROLES).optional(),
    designation: text(120).optional(),
    phone: text(40).optional(),
    organizationId: objectId.nullable().optional(),
    stage: z.enum(CONTACT_STAGES).optional(),
    ownerId: objectId.nullable().optional(),
    tags: tags.optional(),
    notes: text(5000).optional(),
});

const updateBody = createBody
    .omit({ email: true })
    .extend({ lostReason: text(500).optional(), status: z.enum(CONTACT_STATUSES).optional() })
    .refine((b) => Object.keys(b).length > 0, "Nothing to update");

const listQuery = z.object({
    q: text(100).optional(),
    stage: z.enum(CONTACT_STAGES).optional(),
    status: z.enum(CONTACT_STATUSES).optional(),
    organizationId: objectId.optional(),
    ownerId: objectId.optional(),
    role: z.enum(CONTACT_ROLES).optional(),
    tag: text(40).optional(),
    stale: z
        .enum(["true", "false"])
        .transform((v) => v === "true")
        .optional(),
    sort: z.enum(CONTACT_SORTS).default("updated"),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
});

const bulkBody = z.object({
    ids: z.array(objectId).min(1).max(200),
    change: z
        .object({
            stage: z.enum(CONTACT_STAGES),
            lostReason: text(500),
            ownerId: objectId.nullable(),
            status: z.enum(CONTACT_STATUSES),
            addTags: tags,
        })
        .partial()
        .refine((b) => Object.keys(b).length > 0, "Nothing to update"),
});

const importBody = z.object({
    rows: z
        .array(
            z.object({
                email: emailAddress,
                name: text(120).optional(),
                role: z.enum(CONTACT_ROLES).optional(),
                designation: text(120).optional(),
                phone: text(40).optional(),
                college: text(200).optional(),
                city: text(100).optional(),
                tags: tags.optional(),
                notes: text(2000).optional(),
            }),
        )
        .min(1)
        .max(500),
    updateExisting: z.boolean().default(false),
    createColleges: z.boolean().default(true),
});

const mergeBody = z.object({ keepId: objectId, mergeId: objectId });
const noteBody = z.object({ text: text(2000).min(1, "is required") });

const pipelineQuery = z.object({ q: text(100).optional(), ownerId: objectId.optional() });

export class ContactsController {
    constructor(private readonly service: ContactsService) {}

    list = async (c: Context<AppEnv>) => c.json(await this.service.list(parseQuery(c, listQuery)));

    detail = async (c: Context<AppEnv>) =>
        c.json(await this.service.detail(currentAuth(c).user, parseParams(c, idParams).id));

    create = async (c: Context<AppEnv>) => {
        const { user } = currentAuth(c);
        return c.json(await this.service.create(user.id, await parseBody(c, createBody)), 201);
    };

    update = async (c: Context<AppEnv>) => {
        const { user } = currentAuth(c);
        const { id } = parseParams(c, idParams);
        return c.json(await this.service.update(user, id, await parseBody(c, updateBody)));
    };

    tags = async (c: Context<AppEnv>) => c.json((await this.service.tags()).sort((a, b) => a.localeCompare(b)));

    note = async (c: Context<AppEnv>) => {
        const { id } = parseParams(c, idParams);
        return c.json(await this.service.note(currentAuth(c).user.id, id, (await parseBody(c, noteBody)).text), 201);
    };

    bulk = async (c: Context<AppEnv>) => {
        const { ids, change } = await parseBody(c, bulkBody);
        return c.json(await this.service.bulkUpdate(currentAuth(c).user, ids, change));
    };

    remove = async (c: Context<AppEnv>) => {
        await this.service.remove(currentAuth(c).user.id, parseParams(c, idParams).id);
        return c.json({ ok: true });
    };

    import = async (c: Context<AppEnv>) => {
        const { rows, ...options } = await parseBody(c, importBody);
        return c.json(await this.service.importRows(currentAuth(c).user.id, rows, options));
    };

    export = async (c: Context<AppEnv>) => {
        const csv = await this.service.exportCsv(parseQuery(c, listQuery));
        return c.body(csv, 200, {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="contacts.csv"',
        });
    };

    duplicates = async (c: Context<AppEnv>) => c.json(await this.service.duplicates());

    merge = async (c: Context<AppEnv>) => {
        const { keepId, mergeId } = await parseBody(c, mergeBody);
        return c.json(await this.service.merge(currentAuth(c).user.id, keepId, mergeId));
    };

    pipeline = async (c: Context<AppEnv>) => c.json(await this.service.pipeline(parseQuery(c, pipelineQuery)));
}

export const createContactsRoutes = (controller: ContactsController) =>
    new Hono<AppEnv>()
        .get("/contacts", requireAuth, controller.list)
        .post("/contacts", requireAuth, controller.create)
        .get("/contacts/tags", requireAuth, controller.tags)
        .get("/contacts/export", requireRole("admin"), controller.export)
        .post("/contacts/import", requireAuth, controller.import)
        .post("/contacts/bulk", requireAuth, controller.bulk)
        .get("/contacts/duplicates", requireAuth, controller.duplicates)
        .post("/contacts/merge", requireRole("admin"), controller.merge)
        .get("/contacts/:id", requireAuth, controller.detail)
        .post("/contacts/:id/notes", requireAuth, controller.note)
        .delete("/contacts/:id", requireRole("admin"), controller.remove)
        .patch("/contacts/:id", requireAuth, controller.update)
        .get("/pipeline", requireAuth, controller.pipeline);
