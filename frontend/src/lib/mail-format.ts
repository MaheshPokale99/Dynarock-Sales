import type { Address, ComposeMode, Message } from "@/lib/api";
import { formatFull, formatListTime } from "@/lib/format";

export const displayName = (a: Address) => a.name || a.email.split("@")[0] || a.email;

export const isEmail = (s: string) => /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/.test(s);

export const listTime = (iso: string) => formatListTime(iso);
export const fullTime = (iso: string) => formatFull(iso);

export function fileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const plainText = (html: string) =>
    html
        .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();

export function subjectFor(mode: ComposeMode, subject: string) {
    if (mode === "new") return "";
    const prefix = mode === "forward" ? "Fwd:" : "Re:";
    return subject.toLowerCase().startsWith(prefix.toLowerCase()) ? subject : `${prefix} ${subject}`;
}

export function replyRecipients(mode: ComposeMode, m: Message, mailbox: string): { to: string[]; cc: string[] } {
    if (mode === "forward" || mode === "new") return { to: [], cc: [] };
    const own = mailbox.toLowerCase();
    const others = (list: Address[]) => [...new Set(list.map((a) => a.email.toLowerCase()))].filter((e) => e !== own);
    const to = m.direction === "inbound" ? [m.from.email.toLowerCase()] : others(m.to);
    if (mode === "reply") return { to, cc: [] };
    const allTo = m.direction === "inbound" ? [...new Set([...to, ...others(m.to)])] : to;
    return { to: allTo, cc: others(m.cc).filter((e) => !allTo.includes(e)) };
}

export const replyAllCount = (m: Message, mailbox: string) => {
    const { to, cc } = replyRecipients("reply_all", m, mailbox);
    return to.length + cc.length;
};

export function parseAddresses(text: string): Address[] {
    const found: Address[] = [];
    const parts: string[] = [];
    let current = "";
    let quoted = false;
    let angle = false;
    for (const ch of text) {
        if (ch === '"') quoted = !quoted;
        else if (ch === "<") angle = true;
        else if (ch === ">") angle = false;
        if (!quoted && !angle && /[,;\n\r\t]/.test(ch)) {
            parts.push(current);
            current = "";
        } else current += ch;
    }
    parts.push(current);

    for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
        const named = /^(.*?)<\s*([^<>]+?)\s*>\s*$/.exec(part);
        if (named) {
            found.push({ name: named[1]!.replace(/["']/g, "").trim(), email: named[2]!.toLowerCase() });
            continue;
        }
        const words = part.split(/\s+/);
        const emails = words.filter(isEmail);
        if (emails.length === 0) found.push({ name: "", email: part.replace(/\s+/g, "").toLowerCase() });
        else if (emails.length === 1 && words.length > 1) {
            const name = words.filter((w) => !isEmail(w)).join(" ");
            found.push({ name: name.replace(/["'()-]/g, "").trim(), email: emails[0]!.toLowerCase() });
        } else for (const email of emails) found.push({ name: "", email: email.toLowerCase() });
    }
    return found;
}
