import { Schema, type Types } from "mongoose";
import { EMAIL_FORMATS, type EmailFormat } from "../mail/email-layout.js";

export interface WorkspaceDoc {
    _id: string;
    company: { name: string; tagline: string; websiteUrl: string; phone: string; address: string };
    brand: { color: string | null; logoUrl: string | null; logoHeight: number };
    logo: { data: Buffer; mimeType: string; version: string } | null;
    email: {
        defaultFormat: EmailFormat;
        demoUrl: string | null;
        demoLabel: string;
        footerNote: string;
        senderSuffix: string;
    };
    limits: { userDailySends: number | null; mailboxDailySends: number | null; aiDailyCalls: number | null };
    ai: { instructions: string; suggestReplies: boolean; defaultTone: string };
    sales: { staleDays: number };
    contentVersion: string;
    updatedBy: Types.ObjectId | null;
    updatedAt: Date;
}

const sub = (shape: Record<string, unknown>) => new Schema(shape as Record<string, never>, { _id: false });

export const workspaceSchema = new Schema<WorkspaceDoc>(
    {
        _id: { type: String },
        company: {
            type: sub({ name: String, tagline: String, websiteUrl: String, phone: String, address: String }),
            default: () => ({}),
        },
        brand: {
            type: sub({
                color: { type: String, default: null },
                logoUrl: { type: String, default: null },
                logoHeight: Number,
            }),
            default: () => ({}),
        },
        logo: { type: sub({ data: Buffer, mimeType: String, version: String }), default: null },
        email: {
            type: sub({
                defaultFormat: { type: String, enum: EMAIL_FORMATS },
                demoUrl: { type: String, default: null },
                demoLabel: String,
                footerNote: String,
                senderSuffix: String,
            }),
            default: () => ({}),
        },
        limits: {
            type: sub({
                userDailySends: { type: Number, default: null },
                mailboxDailySends: { type: Number, default: null },
                aiDailyCalls: { type: Number, default: null },
            }),
            default: () => ({}),
        },
        ai: {
            type: sub({ instructions: String, suggestReplies: Boolean, defaultTone: String }),
            default: () => ({}),
        },
        sales: { type: sub({ staleDays: Number }), default: () => ({}) },
        contentVersion: { type: String, default: "" },
        updatedBy: { type: Schema.Types.ObjectId, default: null },
    },
    { timestamps: { createdAt: false, updatedAt: true }, versionKey: false },
);
