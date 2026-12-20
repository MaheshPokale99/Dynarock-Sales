import addressparser from "nodemailer/lib/addressparser";
import MailComposer from "nodemailer/lib/mail-composer";
import type { GmailMessage, GmailPart } from "./gmail.types.js";

export interface Address {
    email: string;
    name: string;
}

export interface OutgoingAttachment {
    filename: string;
    contentType: string;
    content: Buffer;
}

export interface OutgoingMessage {
    from: Address;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    html: string;
    inReplyTo?: string;
    references?: string[];
    attachments?: OutgoingAttachment[];
    listUnsubscribe?: string;
}

export interface ParsedAttachment {
    filename: string;
    mimeType: string;
    size: number;
    gmailAttachmentId: string;
    contentId?: string;
}

export interface ParsedMessage {
    gmailMessageId: string;
    gmailThreadId: string;
    labelIds: string[];
    rfcMessageId: string;
    inReplyTo: string | null;
    references: string[];
    from: Address;
    to: Address[];
    cc: Address[];
    bcc: Address[];
    subject: string;
    html: string;
    text: string;
    snippet: string;
    sentAt: Date;
    attachments: ParsedAttachment[];
    isAutoReply: boolean;
    authResult: AuthResult;
    failedRecipients: string[];
}

export type AuthResult = "pass" | "fail" | "unknown";

// Gmail's own verdict on the sender (DMARC, else SPF/DKIM), from the header Gmail adds on receipt.
export function parseAuthResult(value: string | undefined): AuthResult {
    if (!value || !/^\s*mx\.google\.com\s*;/i.test(value)) return "unknown";
    const result = (method: string) => new RegExp(`\\b${method}=(\\w+)`, "i").exec(value)?.[1]?.toLowerCase();
    const dmarc = result("dmarc");
    if (dmarc === "pass") return "pass";
    if (dmarc === "fail") return "fail";
    const spf = result("spf");
    const dkim = result("dkim");
    if (spf === "pass" || dkim === "pass") return "pass";
    if (spf === "fail" || spf === "softfail" || dkim === "fail") return "fail";
    return "unknown";
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const decodeEntities = (s: string) =>
    s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
        if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? match;
        const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    });

export const textToHtml = (text: string) => `<div>${escapeHtml(text).replace(/\r?\n/g, "<br>")}</div>`;

const linkText = (_match: string, href: string, label: string) => {
    const text = label.replace(/<[^>]+>/g, "").trim();
    const url = href.replace(/^mailto:/i, "").trim();
    if (!text) return "";
    return /^(https?:|mailto:)/i.test(href) && !text.includes(url) && !url.includes(text) ? `${text} (${url})` : text;
};

export function htmlToText(html: string): string {
    return html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<div class="em-pre"[^>]*>[^<]*<\/div>/g, "")
        .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, "")
        .replace(/<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, linkText)
        .replace(/<hr[^>]*>/gi, "\n----\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(td|th)>\s*<(td|th)\b/gi, "</$1>  <$2")
        .replace(/<\/(p|h[1-6]|blockquote|ul|ol)>/gi, "\n\n")
        .replace(/<\/(div|li|tr)>/gi, "\n")
        .replace(/<li[^>]*>\s*(<p[^>]*>)?/gi, "• ")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export function parseAddresses(value: string | undefined): Address[] {
    if (!value) return [];
    return addressparser(value, { flatten: true })
        .filter((a) => a.address)
        .map((a) => ({ email: a.address.toLowerCase(), name: a.name }));
}

const formatAddress = (a: Address) => (a.name ? { name: a.name, address: a.email } : a.email);

// RFC 2822 message, base64url encoded for users.messages.send.
export async function buildRawMessage(msg: OutgoingMessage): Promise<string> {
    const node = new MailComposer({
        from: formatAddress(msg.from),
        to: msg.to,
        cc: msg.cc,
        bcc: msg.bcc,
        subject: msg.subject,
        html: msg.html,
        text: htmlToText(msg.html),
        inReplyTo: msg.inReplyTo,
        references: msg.references,
        attachments: msg.attachments,
        ...(msg.listUnsubscribe
            ? {
                  // Set directly: MailComposer ignores the "list" option.
                  headers: {
                      "List-Unsubscribe": `<${msg.listUnsubscribe}>`,
                      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                  },
              }
            : {}),
    }).compile();
    // Gmail needs the Bcc header to deliver to Bcc recipients (it strips it from what they receive).
    node.keepBcc = true;
    const raw = await node.build();
    return raw.toString("base64url");
}

const header = (part: GmailPart | undefined, name: string) =>
    part?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value;

function decodeBody(part: GmailPart): string {
    const data = part.body?.data;
    if (!data) return "";
    const charset = /charset="?([^";]+)"?/i.exec(header(part, "content-type") ?? "")?.[1] ?? "utf-8";
    const bytes = Buffer.from(data, "base64url");
    try {
        return new TextDecoder(charset.trim().toLowerCase()).decode(bytes);
    } catch {
        return bytes.toString("utf8");
    }
}

function walk(part: GmailPart, visit: (p: GmailPart) => void) {
    visit(part);
    for (const child of part.parts ?? []) walk(child, visit);
}

const BOUNCE_SENDER = /^(mailer-daemon|postmaster)@/i;

function failedRecipients(payload: GmailPart, from: string, subject: string, text: string): string[] {
    if (!BOUNCE_SENDER.test(from) || /delay/i.test(subject)) return [];
    const listed = header(payload, "x-failed-recipients")?.match(/[^\s,;<>]+@[^\s,;<>]+/g) ?? [];
    const reported = [
        ...text.matchAll(
            /(?:final-recipient:\s*rfc822;|message wasn't delivered to|delivered to)\s*<?([^\s<>;,]+@[^\s<>;,]+)/gi,
        ),
    ].map((m) => m[1]!.replace(/[.)]+$/, ""));
    return [...new Set([...listed, ...reported].map((e) => e.toLowerCase()))];
}

const messageIds = (value: string | undefined) => value?.match(/<[^>]+>/g) ?? [];

export function parseGmailMessage(message: GmailMessage): ParsedMessage {
    const payload = message.payload ?? { mimeType: "text/plain" };
    let html = "";
    let text = "";
    const attachments: ParsedAttachment[] = [];

    walk(payload, (part) => {
        const disposition = header(part, "content-disposition") ?? "";
        const contentId = header(part, "content-id")?.replace(/^<|>$/g, "");
        const isAttachment = Boolean(part.filename) || /attachment/i.test(disposition);
        if (isAttachment && part.body?.attachmentId) {
            attachments.push({
                filename: part.filename || "attachment",
                mimeType: part.mimeType,
                size: part.body.size ?? 0,
                gmailAttachmentId: part.body.attachmentId,
                ...(contentId ? { contentId } : {}),
            });
        } else if (!isAttachment && part.mimeType === "text/html" && !html) {
            html = decodeBody(part);
        } else if (!isAttachment && part.mimeType === "text/plain" && !text) {
            text = decodeBody(part);
        }
    });

    if (!html && text) html = textToHtml(text);
    if (!text && html) text = htmlToText(html);

    const autoSubmitted = header(payload, "auto-submitted");
    const from = parseAddresses(header(payload, "from"))[0] ?? { email: "unknown", name: "" };
    const subject = header(payload, "subject") ?? "";
    return {
        gmailMessageId: message.id,
        gmailThreadId: message.threadId,
        labelIds: message.labelIds ?? [],
        rfcMessageId: messageIds(header(payload, "message-id"))[0] ?? `<${message.id}@gmail>`,
        inReplyTo: messageIds(header(payload, "in-reply-to"))[0] ?? null,
        references: messageIds(header(payload, "references")),
        from,
        to: parseAddresses(header(payload, "to")),
        cc: parseAddresses(header(payload, "cc")),
        bcc: parseAddresses(header(payload, "bcc")),
        subject,
        html,
        text,
        snippet: message.snippet ? decodeEntities(message.snippet) : text.slice(0, 200),
        sentAt: new Date(Number(message.internalDate ?? Date.now())),
        attachments,
        isAutoReply:
            (Boolean(autoSubmitted) && autoSubmitted !== "no") ||
            Boolean(header(payload, "x-autoreply") ?? header(payload, "x-autorespond")),
        authResult: parseAuthResult(header(payload, "authentication-results")),
        failedRecipients: failedRecipients(payload, from.email, subject, text),
    };
}
