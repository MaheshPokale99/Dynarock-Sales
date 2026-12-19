import { z } from "zod";
import { MAX_AVATAR_LENGTH, MAX_SIGNATURE_LENGTH, MAX_SIGNATURES } from "../../common/constants.js";
import { emailAddress, password, personName } from "../../common/http/schemas.js";

export const loginBody = z.object({ email: emailAddress, password: z.string().min(1, "is required").max(256) });

export const tokenParams = z.object({ token: z.string().min(20).max(200) });

export const acceptInviteBody = z.object({ token: z.string().min(20).max(200), password });

export const changePasswordBody = z.object({
    currentPassword: z.string().min(1, "is required"),
    newPassword: password,
});

const signature = z.object({
    id: z.string().min(1).max(40),
    name: z.string().trim().min(1, "is required").max(60),
    html: z.string().max(MAX_SIGNATURE_LENGTH),
});

export const updateProfileBody = z
    .object({
        name: personName,
        signatureHtml: z.string().max(MAX_SIGNATURE_LENGTH),
        signatures: z
            .array(signature)
            .max(MAX_SIGNATURES)
            .refine((list) => new Set(list.map((s) => s.id)).size === list.length, "ids must be unique"),
        defaultSignatureId: z.string().max(40).nullable(),
        designation: z.string().trim().max(120),
        phone: z.string().trim().max(40),
        avatar: z
            .string()
            .max(MAX_AVATAR_LENGTH, "is too large")
            .refine(
                (v) => v === "" || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
                "must be an image",
            ),
    })
    .partial()
    .refine((b) => Object.keys(b).length > 0, "Nothing to update");
