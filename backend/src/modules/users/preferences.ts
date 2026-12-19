import { z } from "zod";

const isTimeZone = (tz: string) => {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: tz });
        return true;
    } catch {
        return false;
    }
};

const hour = z.number().int().min(0).max(23);

const shape = {
    density: z.enum(["comfortable", "compact"]),
    textSize: z.enum(["small", "default", "large"]),
    readingPane: z.enum(["right", "bottom", "off"]),
    contactPanel: z.boolean(),
    landingPage: z.enum(["/inbox", "/dashboard", "/pipeline", "/contacts", "/follow-ups", "/approvals"]),
    dateFormat: z.enum(["dmy", "mdy", "ymd"]),
    timeFormat: z.enum(["12h", "24h"]),
    timeZone: z
        .string()
        .max(60)
        .refine((v) => v === "auto" || isTimeZone(v), "is not a known time zone"),

    emailFormat: z.enum(["workspace", "simple", "branded"]),
    signatureOnReplies: z.boolean(),
    replyBehaviour: z.enum(["reply", "reply_all"]),
    markReadDelay: z.union([z.literal(-1), z.literal(0), z.literal(2), z.literal(5)]),
    undoSeconds: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(20), z.literal(30)]),
    confirmSend: z.boolean(),
    remindSubject: z.boolean(),
    remindAttachment: z.boolean(),
    followUpDefault: z.enum(["on", "off"]),
    scheduleHour: hour,
    previewDevice: z.enum(["desktop", "mobile"]),
    remoteImages: z.enum(["always", "ask"]),
    messageOrder: z.enum(["oldest", "newest"]),

    notifyNewMail: z.boolean(),
    notifyReplies: z.boolean(),
    notifyBounces: z.boolean(),
    notifyFollowUps: z.boolean(),
    notifyApprovals: z.boolean(),
    notifySound: z.enum(["none", "chime", "ping", "soft"]),
    notifyPreview: z.boolean(),
    quietHours: z.object({ enabled: z.boolean(), from: hour, to: hour }),
};

export const preferencesPatch = z
    .object(shape)
    .partial()
    .refine((b) => Object.keys(b).length > 0, "Nothing to update");

export type Preferences = z.infer<z.ZodObject<typeof shape>>;

const DEFAULT_PREFERENCES: Preferences = {
    density: "comfortable",
    textSize: "default",
    readingPane: "right",
    contactPanel: true,
    landingPage: "/inbox",
    dateFormat: "dmy",
    timeFormat: "12h",
    timeZone: "auto",
    emailFormat: "workspace",
    signatureOnReplies: true,
    replyBehaviour: "reply",
    markReadDelay: 0,
    undoSeconds: 10,
    confirmSend: false,
    remindSubject: true,
    remindAttachment: true,
    followUpDefault: "on",
    scheduleHour: 9,
    previewDevice: "desktop",
    remoteImages: "always",
    messageOrder: "oldest",
    notifyNewMail: true,
    notifyReplies: true,
    notifyBounces: true,
    notifyFollowUps: true,
    notifyApprovals: true,
    notifySound: "chime",
    notifyPreview: true,
    quietHours: { enabled: false, from: 20, to: 8 },
};

export const withDefaults = (stored: Partial<Preferences> | null | undefined): Preferences => ({
    ...DEFAULT_PREFERENCES,
    ...(stored ?? {}),
});
