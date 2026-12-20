import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { ValidationError } from "../../common/errors/app-error.js";
import type { AppConfig } from "../../config/env.js";
import type { Models } from "../../database/models.js";
import type { ActivitiesRepository } from "../activities/activities.repository.js";
import type { EmailBrand } from "../mail/email-layout.js";
import type { WorkspaceDoc } from "./workspace.model.js";

const ID = "global";
const BRAND_COLOR = "#111111";
const CACHE_MS = 15_000;
const MAX_LOGO_BYTES = 300 * 1024;
const LOGO_DATA_URL = /^data:(image\/(?:png|jpeg|gif));base64,([A-Za-z0-9+/=]+)$/;

export interface WorkspaceSettings {
    company: WorkspaceDoc["company"];
    brand: { color: string; logoUrl: string | null; logoHeight: number; logoUploaded: boolean };
    email: WorkspaceDoc["email"];
    limits: { userDailySends: number; mailboxDailySends: number; aiDailyCalls: number };
    ai: WorkspaceDoc["ai"];
    sales: WorkspaceDoc["sales"];
    updatedAt: Date | null;
}

export type WorkspacePatch = {
    company?: Partial<WorkspaceDoc["company"]>;
    brand?: Partial<WorkspaceDoc["brand"]>;
    email?: Partial<WorkspaceDoc["email"]>;
    limits?: Partial<WorkspaceDoc["limits"]>;
    ai?: Partial<WorkspaceDoc["ai"]>;
    sales?: Partial<WorkspaceDoc["sales"]>;
};

interface Deps {
    models: Models;
    activities: ActivitiesRepository;
    config: Pick<AppConfig, "email" | "limits" | "apiUrl" | "appUrl">;
}

const clean = <T extends object>(value: T | null | undefined): Partial<T> =>
    Object.fromEntries(Object.entries(value ?? {}).filter(([, v]) => v !== null && v !== undefined)) as Partial<T>;

export class WorkspaceService {
    private cached: { at: number; doc: WorkspaceDoc | null } | null = null;

    constructor(private readonly deps: Deps) {}

    private async doc(): Promise<WorkspaceDoc | null> {
        if (this.cached && Date.now() - this.cached.at < CACHE_MS) return this.cached.doc;
        const doc = await this.deps.models.Workspace.findById(ID).select("-logo.data").lean<WorkspaceDoc>();
        this.cached = { at: Date.now(), doc };
        return doc;
    }

    async settings(): Promise<WorkspaceSettings> {
        const doc = await this.doc();
        const { email, limits, apiUrl } = this.deps.config;
        const uploaded = doc?.logo?.version ? `${apiUrl}/brand/logo/${doc.logo.version}` : null;
        return {
            company: {
                name: "Dynarock",
                tagline: "The operating system for your campus",
                websiteUrl: "https://dynarock.in",
                phone: "",
                address: "",
                ...clean(doc?.company),
            },
            brand: {
                color: doc?.brand?.color ?? BRAND_COLOR,
                logoUrl: uploaded ?? doc?.brand?.logoUrl ?? email.logoUrl,
                logoHeight: doc?.brand?.logoHeight ?? 32,
                logoUploaded: uploaded !== null,
            },
            email: {
                defaultFormat: "branded",
                demoLabel: "Book a demo",
                footerNote: "",
                senderSuffix: "Dynarock",
                ...clean(doc?.email),
                demoUrl: doc?.email?.demoUrl ?? email.demoUrl,
            },
            limits: {
                userDailySends: doc?.limits?.userDailySends ?? limits.userDailySends,
                mailboxDailySends: doc?.limits?.mailboxDailySends ?? limits.mailboxDailySends,
                aiDailyCalls: doc?.limits?.aiDailyCalls ?? limits.aiDailyCalls,
            },
            ai: { instructions: "", suggestReplies: true, defaultTone: "professional", ...clean(doc?.ai) },
            sales: { staleDays: 14, ...clean(doc?.sales) },
            updatedAt: doc?.updatedAt ?? null,
        };
    }

    async brand(override: WorkspacePatch = {}): Promise<EmailBrand> {
        const s = await this.settings();
        const company = { ...s.company, ...clean(override.company) };
        const email = { ...s.email, ...clean(override.email) };
        const demoUrl = override.email && "demoUrl" in override.email ? override.email.demoUrl : email.demoUrl;
        return {
            companyName: company.name,
            tagline: company.tagline,
            websiteUrl: company.websiteUrl,
            phone: company.phone,
            address: company.address,
            logoUrl: s.brand.logoUploaded ? s.brand.logoUrl : (override.brand?.logoUrl ?? s.brand.logoUrl),
            markUrl: `${this.deps.config.appUrl.replace(/\/+$/, "")}/email-logo.png`,
            logoHeight: override.brand?.logoHeight ?? s.brand.logoHeight,
            brandColor: override.brand?.color ?? s.brand.color,
            demoUrl: demoUrl ?? null,
            demoLabel: email.demoLabel,
            footerNote: email.footerNote,
        };
    }

    async update(userId: string, patch: WorkspacePatch): Promise<WorkspaceSettings> {
        const set: Record<string, unknown> = { updatedBy: new Types.ObjectId(userId) };
        for (const [section, values] of Object.entries(patch)) {
            for (const [key, value] of Object.entries(values ?? {})) set[`${section}.${key}`] = value;
        }
        await this.deps.models.Workspace.updateOne({ _id: ID }, { $set: set }, { upsert: true });
        this.cached = null;
        await this.deps.activities.record({
            actor: { type: "user", userId },
            action: "workspace.updated",
            meta: { fields: Object.keys(set).filter((k) => k !== "updatedBy") },
        });
        return this.settings();
    }

    async setLogo(userId: string, dataUrl: string | null): Promise<WorkspaceSettings> {
        let logo: WorkspaceDoc["logo"] = null;
        if (dataUrl) {
            const match = LOGO_DATA_URL.exec(dataUrl);
            if (!match) throw new ValidationError("Use a PNG, JPEG or GIF logo; other formats don't show in Outlook");
            const data = Buffer.from(match[2]!, "base64");
            if (data.length > MAX_LOGO_BYTES) throw new ValidationError("The logo can be at most 300 KB");
            logo = {
                data,
                mimeType: match[1]!,
                version: createHash("sha256").update(data).digest("hex").slice(0, 16),
            };
        }
        await this.deps.models.Workspace.updateOne(
            { _id: ID },
            { $set: { logo, updatedBy: new Types.ObjectId(userId) } },
            { upsert: true },
        );
        this.cached = null;
        await this.deps.activities.record({
            actor: { type: "user", userId },
            action: "workspace.updated",
            meta: { fields: ["logo"] },
        });
        return this.settings();
    }

    async logo(): Promise<{ content: Buffer; mimeType: string } | null> {
        const doc = await this.deps.models.Workspace.findById(ID).select("logo").lean<WorkspaceDoc>();
        if (!doc?.logo?.data) return null;
        const raw = doc.logo.data as unknown as Buffer | { buffer: Uint8Array };
        return {
            content: Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer),
            mimeType: doc.logo.mimeType,
        };
    }
}
