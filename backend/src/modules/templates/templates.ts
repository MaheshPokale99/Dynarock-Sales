import { createHash } from "node:crypto";
import { Hono, type Context } from "hono";
import { Schema, Types } from "mongoose";
import { z } from "zod";
import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors/app-error.js";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseBody, parseParams, parsePatch } from "../../common/http/request.js";
import { emailAddress, idParams } from "../../common/http/schemas.js";
import type { Models } from "../../database/models.js";
import { currentAuth, requireAuth, requireRole } from "../auth/auth.middleware.js";
import type { ContentChanges } from "../content/content.types.js";
import type { ContactDoc } from "../contacts/contact.model.js";
import type { OrganizationDoc } from "../organizations/organization.model.js";
import type { User } from "../users/users.types.js";
import { STARTER_TEMPLATES, type StarterTemplate } from "./templates.seed.js";

export const TEMPLATE_CATEGORIES = [
    "intro",
    "follow_up",
    "demo",
    "proposal",
    "meeting",
    "onboarding",
    "thank_you",
    "other",
] as const;
type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export interface TemplateDoc {
    _id: Types.ObjectId;
    name: string;
    category: TemplateCategory;
    subject: string;
    html: string;
    usageCount: number;
    createdBy: Types.ObjectId | null;
    createdAt: Date;
    updatedAt: Date;
}

export const templateSchema = new Schema<TemplateDoc>(
    {
        name: { type: String, required: true, trim: true },
        category: { type: String, enum: TEMPLATE_CATEGORIES, default: "other" },
        subject: { type: String, default: "" },
        html: { type: String, default: "" },
        usageCount: { type: Number, default: 0 },
        createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true },
);
templateSchema.index({ category: 1, name: 1 });

const FIRST_RUN_TEMPLATES = 4;

const fingerprint = (t: Pick<TemplateDoc, "subject" | "html">) =>
    createHash("sha256").update(`${t.subject}\n${t.html}`).digest("hex").slice(0, 16);

const starterFields = ({ name, category, subject, html }: StarterTemplate) => ({ name, category, subject, html });

const toDto = (t: TemplateDoc) => ({
    id: t._id.toHexString(),
    name: t.name,
    category: t.category,
    subject: t.subject,
    html: t.html,
    usageCount: t.usageCount,
    createdBy: t.createdBy?.toHexString() ?? null,
    updatedAt: t.updatedAt,
});

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Replaces {{field}} with values; unknown or empty fields fall back to a neutral word.
export function fillTemplate(text: string, values: Record<string, string>, html: boolean): string {
    return text.replace(/\{\{\s*([a-zA-Z.]+)\s*\}\}/g, (_, key: string) => {
        const value = values[key] || FALLBACKS[key] || "";
        return html ? escapeHtml(value) : value;
    });
}

const FALLBACKS: Record<string, string> = {
    "contact.firstName": "there",
    "contact.name": "there",
    "organization.name": "your institution",
    "organization.city": "your city",
};

const firstName = (name: string) => name.replace(/^(dr|mr|mrs|ms|prof)\.?\s+/i, "").split(/\s+/)[0] ?? "";

export class TemplatesService {
    constructor(private readonly models: Models) {}

    async list() {
        const docs = await this.models.Template.find().sort({ category: 1, name: 1 }).lean<TemplateDoc[]>();
        return docs.map(toDto);
    }

    async create(userId: string, input: TemplateInput) {
        const doc = await this.models.Template.create({ ...input, createdBy: new Types.ObjectId(userId) });
        return toDto(doc.toObject<TemplateDoc>());
    }

    async update(user: User, id: string, input: Partial<TemplateInput>) {
        await this.requireEditable(user, id);
        const doc = await this.models.Template.findByIdAndUpdate(
            id,
            { $set: input },
            { returnDocument: "after" },
        ).lean<TemplateDoc>();
        return toDto(doc!);
    }

    async remove(user: User, id: string) {
        await this.requireEditable(user, id);
        await this.models.Template.deleteOne({ _id: id });
    }

    // Fills the template for the first recipient and counts the use.
    async render(user: User, id: string, to: string[], track = true) {
        const template = Types.ObjectId.isValid(id)
            ? await this.models.Template.findById(id).lean<TemplateDoc>()
            : null;
        if (!template) throw new NotFoundError("Template not found");
        const contact = to[0]
            ? await this.models.Contact.findOne({ email: to[0].toLowerCase() }).lean<ContactDoc>()
            : null;
        const org = contact?.organizationId
            ? await this.models.Organization.findById(contact.organizationId).lean<OrganizationDoc>()
            : null;
        const values: Record<string, string> = {
            "contact.firstName": firstName(contact?.name ?? ""),
            "contact.name": contact?.name ?? "",
            "contact.designation": contact?.designation ?? "",
            "organization.name": org?.name ?? "",
            "organization.city": org?.city ?? "",
            "sender.name": user.name,
            "sender.firstName": firstName(user.name),
            "sender.designation": user.designation ?? "",
            "sender.phone": user.phone ?? "",
        };
        if (track) await this.models.Template.updateOne({ _id: template._id }, { $inc: { usageCount: 1 } });
        return {
            subject: fillTemplate(template.subject, values, false),
            html: fillTemplate(template.html, values, true),
        };
    }

    async seedIfEmpty(): Promise<number> {
        if ((await this.models.Template.countDocuments()) > 0) return 0;
        const first = STARTER_TEMPLATES.slice(0, FIRST_RUN_TEMPLATES).map(starterFields);
        await this.models.Template.insertMany(first);
        return first.length;
    }

    async addMissingStarters(): Promise<{ added: number }> {
        const existing = new Set((await this.models.Template.distinct("name")).map((n) => n.toLowerCase()));
        const missing = STARTER_TEMPLATES.filter((t) => !existing.has(t.name.toLowerCase()));
        if (missing.length) await this.models.Template.insertMany(missing.map(starterFields));
        return { added: missing.length };
    }

    async updateStarters(apply: boolean): Promise<ContentChanges> {
        const docs = await this.models.Template.find().lean<TemplateDoc[]>();
        const changes: ContentChanges = { updated: [], added: [], kept: [] };
        for (const starter of STARTER_TEMPLATES) {
            const doc = docs.find((d) => d.name.toLowerCase() === starter.name.toLowerCase());
            if (!doc) {
                changes.added.push(starter.name);
                if (apply) await this.models.Template.create(starterFields(starter));
                continue;
            }
            const current = fingerprint(doc);
            if (current === fingerprint(starter)) continue;
            if (doc.createdBy || !starter.earlier?.includes(current)) {
                changes.kept.push(doc.name);
                continue;
            }
            changes.updated.push(starter.name);
            if (apply) {
                await this.models.Template.updateOne(
                    { _id: doc._id, subject: doc.subject, html: doc.html },
                    { $set: { subject: starter.subject, html: starter.html } },
                );
            }
        }
        return changes;
    }

    // Admins edit any template; others only their own.
    private async requireEditable(user: User, id: string) {
        const t = Types.ObjectId.isValid(id) ? await this.models.Template.findById(id).lean<TemplateDoc>() : null;
        if (!t) throw new NotFoundError("Template not found");
        if (user.role !== "admin" && t.createdBy?.toHexString() !== user.id) {
            throw t.createdBy
                ? new ForbiddenError("Only the person who made this template or an admin can change it")
                : new ConflictError("Only an admin can change the starter templates");
        }
    }
}

const templateBody = z.object({
    name: z.string().trim().min(1, "is required").max(120),
    category: z.enum(TEMPLATE_CATEGORIES).default("other"),
    subject: z.string().trim().max(300).default(""),
    html: z.string().min(1, "is required").max(200_000),
});
type TemplateInput = z.infer<typeof templateBody>;
const renderBody = z.object({
    to: z.array(emailAddress).max(50).default([]),
    track: z.boolean().default(true),
});

export class TemplatesController {
    constructor(private readonly service: TemplatesService) {}

    list = async (c: Context<AppEnv>) => c.json(await this.service.list());

    create = async (c: Context<AppEnv>) =>
        c.json(await this.service.create(currentAuth(c).user.id, await parseBody(c, templateBody)), 201);

    update = async (c: Context<AppEnv>) => {
        const { user } = currentAuth(c);
        return c.json(await this.service.update(user, parseParams(c, idParams).id, await parsePatch(c, templateBody)));
    };

    remove = async (c: Context<AppEnv>) => {
        const { user } = currentAuth(c);
        await this.service.remove(user, parseParams(c, idParams).id);
        return c.json({ ok: true });
    };

    render = async (c: Context<AppEnv>) => {
        const { user } = currentAuth(c);
        const { to, track } = await parseBody(c, renderBody);
        return c.json(await this.service.render(user, parseParams(c, idParams).id, to, track));
    };

    addStarters = async (c: Context<AppEnv>) => c.json(await this.service.addMissingStarters());
}

export const createTemplatesRoutes = (controller: TemplatesController) =>
    new Hono<AppEnv>()
        .get("/", requireAuth, controller.list)
        .post("/", requireAuth, controller.create)
        .post("/starters", requireRole("admin"), controller.addStarters)
        .patch("/:id", requireAuth, controller.update)
        .delete("/:id", requireAuth, controller.remove)
        .post("/:id/render", requireAuth, controller.render);
