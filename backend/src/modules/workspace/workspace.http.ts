import { Hono, type Context } from "hono";
import { z } from "zod";
import { NotFoundError } from "../../common/errors/app-error.js";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseBody } from "../../common/http/request.js";
import { currentAuth, requireAuth, requireRole } from "../auth/auth.middleware.js";
import { TONES } from "../ai/prompts.js";
import { composeEmail, EMAIL_FORMATS } from "../mail/email-layout.js";
import type { WorkspaceService } from "./workspace.service.js";

const text = (max: number) => z.string().trim().max(max);
const webUrl = z.url({ protocol: /^https?$/, error: "must start with http:// or https://" }).max(500);
const cap = (max: number) => z.number().int().min(1).max(max).nullable();

const patchBody = z
    .object({
        company: z
            .object({
                name: text(80).min(1),
                tagline: text(140),
                websiteUrl: webUrl,
                phone: text(40),
                address: text(240),
            })
            .partial(),
        brand: z
            .object({
                color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "must be a hex colour like #06294f"),
                logoUrl: webUrl.nullable(),
                logoHeight: z.number().int().min(20).max(64),
            })
            .partial(),
        email: z
            .object({
                defaultFormat: z.enum(EMAIL_FORMATS),
                demoUrl: webUrl.nullable(),
                demoLabel: text(40).min(1),
                footerNote: text(300),
                senderSuffix: text(40),
            })
            .partial(),
        limits: z
            .object({ userDailySends: cap(2000), mailboxDailySends: cap(2000), aiDailyCalls: cap(20_000) })
            .partial(),
        ai: z.object({ instructions: text(2000), suggestReplies: z.boolean(), defaultTone: z.enum(TONES) }).partial(),
        sales: z.object({ staleDays: z.number().int().min(1).max(180) }).partial(),
    })
    .partial();

const logoBody = z.object({ dataUrl: z.string().max(500_000).nullable() });

const SAMPLE =
    "<p>Dear Dr. Rao,</p><p>Thank you for your time today. As discussed, Dynarock brings these areas into one place:</p><ul><li><p>Attendance, exams and student records</p></li><li><p>Fees, library and hostel</p></li></ul><p>Would a short demo next week suit you and your team?</p><p>[[BOOK_DEMO]]</p>";

export class WorkspaceController {
    constructor(private readonly service: WorkspaceService) {}

    get = async (c: Context<AppEnv>) => c.json(await this.service.settings());

    update = async (c: Context<AppEnv>) =>
        c.json(await this.service.update(currentAuth(c).user.id, await parseBody(c, patchBody)));

    setLogo = async (c: Context<AppEnv>) =>
        c.json(await this.service.setLogo(currentAuth(c).user.id, (await parseBody(c, logoBody)).dataUrl));

    preview = async (c: Context<AppEnv>) => {
        const brand = await this.service.brand(await parseBody(c, patchBody));
        const { user } = currentAuth(c);
        const signatureHtml = user.signatureHtml || user.name;
        return c.json({
            branded: composeEmail({ body: SAMPLE, format: "branded", signatureHtml }, brand),
            simple: composeEmail({ body: SAMPLE, format: "simple", signatureHtml }, brand),
        });
    };

    logo = async (c: Context<AppEnv>) => {
        const logo = await this.service.logo();
        if (!logo) throw new NotFoundError("No logo");
        c.header("Content-Type", logo.mimeType);
        c.header("Cache-Control", "public, max-age=31536000, immutable");
        c.header("Cross-Origin-Resource-Policy", "cross-origin");
        c.header("X-Content-Type-Options", "nosniff");
        return c.body(new Uint8Array(logo.content));
    };
}

export const createWorkspaceRoutes = (controller: WorkspaceController) =>
    new Hono<AppEnv>()
        .get("/", requireAuth, controller.get)
        .patch("/", requireRole("admin"), controller.update)
        .put("/logo", requireRole("admin"), controller.setLogo)
        .post("/preview", requireRole("admin"), controller.preview);

export const createBrandRoutes = (controller: WorkspaceController) =>
    new Hono<AppEnv>().get("/brand/logo/:version", controller.logo);
