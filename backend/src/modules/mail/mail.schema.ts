import { z } from "zod";
import { emailAddress, objectId } from "../../common/http/schemas.js";
import { INTENTS } from "../ai/ai.model.js";
import { COMPOSE_MODES } from "../drafts/draft.model.js";
import { EMAIL_FORMATS } from "./email-layout.js";
import { THREAD_FOLDERS } from "./mail.repository.js";

const MAX_HTML = 500_000;
const recipients = z.array(emailAddress).max(50).default([]);

export const sendBody = z.object({
    mode: z.enum(COMPOSE_MODES).default("new"),
    threadId: objectId.optional(),
    replyToMessageId: objectId.optional(),
    to: recipients,
    cc: recipients,
    bcc: recipients,
    subject: z.string().max(300).default(""),
    html: z.string().max(MAX_HTML).default(""),
    attachmentFileIds: z.array(objectId).max(10).default([]),
    draftId: objectId.optional(),
    format: z.enum(EMAIL_FORMATS).optional(),
    signatureId: z.string().max(40).nullable().optional(),
    includeQuote: z.boolean().default(false),
    forwardAttachments: z.array(z.number().int().min(0).max(100)).max(20).default([]),
});

const isoDate = z.iso.datetime().transform((v) => new Date(v));
const flag = z.enum(["true", "false"]).transform((v) => v === "true");

export const listQuery = z.object({
    folder: z.enum(THREAD_FOLDERS).default("all"),
    q: z.string().trim().max(100).optional(),
    sentBy: objectId.optional(),
    before: isoDate.optional(),
    beforeId: objectId.optional(),
    sort: z.enum(["newest", "oldest"]).default("newest"),
    from: z.string().trim().max(200).optional(),
    after: isoDate.optional(),
    until: isoDate.optional(),
    attachments: flag.optional(),
    intent: z.enum(INTENTS).optional(),
    unread: flag.optional(),
});

export const updateThreadBody = z
    .object({
        unread: z.boolean(),
        closed: z.boolean(),
        starred: z.boolean(),
        pinned: z.boolean(),
        snoozedUntil: isoDate.nullable(),
    })
    .partial()
    .refine((b) => Object.keys(b).length > 0, "Nothing to update");

export const bulkThreadsBody = z.object({
    ids: z.array(objectId).min(1).max(100),
    patch: updateThreadBody,
});

export const attachmentParams = z.object({ id: objectId, index: z.coerce.number().int().min(0).max(100) });

export const recipientsQuery = z.object({ q: z.string().max(100).default("") });
