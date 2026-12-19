import { Hono, type Context } from "hono";
import { Schema, Types } from "mongoose";
import { z } from "zod";
import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors/app-error.js";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseBody, parseParams } from "../../common/http/request.js";
import { emailAddress, idParams } from "../../common/http/schemas.js";
import type { Models } from "../../database/models.js";
import { currentAuth, requireAuth, requireRole } from "../auth/auth.middleware.js";
import type { ContactDoc } from "../contacts/contact.model.js";
import type { OrganizationDoc } from "../organizations/organization.model.js";
import type { User } from "../users/users.types.js";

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
const STARTER_TEMPLATES: Pick<TemplateDoc, "name" | "category" | "subject" | "html">[] = [
    {
        name: "Intro to a principal",
        category: "intro",
        subject: "One platform for {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. We help colleges replace separate ERP, LMS and campus tools with one platform covering admissions, attendance, fees, exams and timetables, with AI insights on top.</p><p>Would a 20-minute demo be useful for you and your team? There is also a free plan to try it first.</p>",
    },
    {
        name: "Demo invitation",
        category: "demo",
        subject: "A short Dynarock demo for {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you for your interest. I'd be happy to show you how Dynarock works for a campus like yours in a 20-minute online demo.</p><p>Which day and time suits you this week or next?</p>",
    },
    {
        name: "After the demo",
        category: "follow_up",
        subject: "Thank you for your time",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you for joining the demo. As discussed, our team handles the migration from your existing systems, and you can start with the modules you need most.</p><p>Is there anything else you'd like to see, or should we plan the next step together?</p>",
    },
    {
        name: "Proposal sent",
        category: "proposal",
        subject: "Dynarock proposal for {{organization.name}}",
        html: "<p>Dear {{contact.firstName}},</p><p>Please find our proposal attached. It covers the modules we discussed and the onboarding plan for {{organization.name}}.</p><p>I'm happy to walk you through it on a short call whenever convenient.</p>",
    },
    {
        name: "Intro to an IT head",
        category: "intro",
        subject: "Fewer systems to maintain at {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>I'm {{sender.firstName}} from Dynarock. Most campus IT teams we meet look after separate ERP, LMS, attendance and fee tools, each with its own logins and support calls.</p><p>Dynarock brings these into one platform, and our team handles the data migration with you.</p><p>Could I show you how it would fit your current setup in a 20-minute call?</p>",
    },
    {
        name: "Gentle follow-up",
        category: "follow_up",
        subject: "Following up on my last email",
        html: "<p>Hi {{contact.firstName}},</p><p>I wanted to check whether you had a chance to look at my earlier email about Dynarock for {{organization.name}}.</p><p>If someone else handles campus software, I'd be grateful if you could point me to them.</p>",
    },
    {
        name: "Last follow-up",
        category: "follow_up",
        subject: "Should I close this for now?",
        html: "<p>Hi {{contact.firstName}},</p><p>I haven't heard back, so I'll assume the timing isn't right and won't keep writing.</p><p>If campus software comes up later at {{organization.name}}, just reply to this email and I'll pick it up from here.</p>",
    },
    {
        name: "Demo confirmation",
        category: "meeting",
        subject: "Confirmed: Dynarock demo for {{organization.name}}",
        html: "<p>Hi {{contact.firstName}},</p><p>Thank you, our demo is confirmed.</p><ul><li><strong>Date and time:</strong> [add date and time]</li><li><strong>Where:</strong> [add meeting link]</li><li><strong>Length:</strong> about 20 minutes, plus questions</li></ul><p>If a colleague from admissions, accounts or IT would like to join, please forward this email to them.</p>",
    },
    {
        name: "Migration plan",
        category: "onboarding",
        subject: "Getting {{organization.name}} started on Dynarock",
        html: "<p>Dear {{contact.firstName}},</p><p>Welcome to Dynarock. Here is how we get started:</p><ol><li>You share your current student, staff and fee data with us.</li><li>We import it and check it together with your team.</li><li>We train the people who will use each module.</li><li>You go live module by module, at your pace.</li></ol><p>Who should we work with on your side for the first step?</p>",
    },
    {
        name: "Thank you for choosing us",
        category: "thank_you",
        subject: "Thank you from the Dynarock team",
        html: "<p>Dear {{contact.firstName}},</p><p>Thank you for choosing Dynarock for {{organization.name}}. We look forward to working with you and your team.</p><p>Whenever you need anything, reply to this email and I'll take care of it.</p>",
    },
];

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
        const first = STARTER_TEMPLATES.slice(0, FIRST_RUN_TEMPLATES);
        await this.models.Template.insertMany(first);
        return first.length;
    }

    async addMissingStarters(): Promise<{ added: number }> {
        const existing = new Set((await this.models.Template.distinct("name")).map((n) => n.toLowerCase()));
        const missing = STARTER_TEMPLATES.filter((t) => !existing.has(t.name.toLowerCase()));
        if (missing.length) await this.models.Template.insertMany(missing);
        return { added: missing.length };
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
        return c.json(
            await this.service.update(user, parseParams(c, idParams).id, await parseBody(c, templateBody.partial())),
        );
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
