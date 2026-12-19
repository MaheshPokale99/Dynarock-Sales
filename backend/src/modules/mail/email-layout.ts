const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const EMAIL_FORMATS = ["simple", "branded"] as const;
export type EmailFormat = (typeof EMAIL_FORMATS)[number];

export interface EmailBrand {
    logoUrl: string | null;
    brandColor: string;
    demoUrl: string | null;
    companyName?: string;
    tagline?: string;
    websiteUrl?: string;
    demoLabel?: string;
    phone?: string;
    address?: string;
    footerNote?: string;
    logoHeight?: number;
}

export interface QuotedMessage {
    from: { name: string; email: string };
    to: { name: string; email: string }[];
    cc: { name: string; email: string }[];
    subject: string;
    sentAt: Date;
    html: string;
    outbound: boolean;
}

export interface EmailParts {
    body: string;
    format: EmailFormat;
    signatureHtml?: string;
    quote?: { kind: "reply" | "forward"; message: QuotedMessage } | null;
    unsubscribeUrl?: string | null;
}

export const DEMO_BUTTON_MARKER = "[[BOOK_DEMO]]";

const LAYOUT_ATTR = 'data-layout="dynarock"';
const BODY_START = "<!--email-body-->";
const BODY_END = "<!--/email-body-->";
const FONT = "Arial, Helvetica, sans-serif";
const INK = "#1f2937";
const MUTED = "#6b7280";
const LINE = "#e5e7eb";
const MARKER_BLOCK = /<p[^>]*>\s*\[\[BOOK_DEMO\]\]\s*<\/p>|\[\[BOOK_DEMO\]\]/g;
const MAX_QUOTE_CHARS = 300_000;
const QUOTE_TIMEZONE = "Asia/Kolkata";

const company = (brand: EmailBrand) => brand.companyName?.trim() || "Dynarock";
const website = (brand: EmailBrand) => brand.websiteUrl?.trim() || "https://dynarock.in";
const hostOf = (url: string) => {
    try {
        return new URL(url).host.replace(/^www\./, "");
    } catch {
        return url;
    }
};

function readableInk(hex: string): "#ffffff" | "#111827" {
    const channel = (i: number) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
    return luminance > 0.36 ? "#111827" : "#ffffff";
}

const demoButton = (brand: EmailBrand, url: string) => {
    const color = brand.brandColor;
    const label = escapeHtml(brand.demoLabel?.trim() || "Book a demo");
    return (
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;border-collapse:separate;"><tr>` +
        `<td align="center" bgcolor="${color}" style="border-radius:6px;background:${color};">` +
        `<a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;font-family:${FONT};font-size:15px;line-height:20px;font-weight:bold;color:${readableInk(color)};text-decoration:none;border-radius:6px;border:1px solid ${color};padding:12px 26px;">${label}</a>` +
        `</td></tr></table>`
    );
};

const demoLink = (brand: EmailBrand, url: string) =>
    `<p><a href="${escapeHtml(url)}" target="_blank" style="color:${brand.brandColor};font-weight:bold;">${escapeHtml(brand.demoLabel?.trim() || "Book a demo")}</a></p>`;

const INLINE_STYLES: Record<string, string> = {
    ul: "margin:0 0 16px;padding-left:24px;",
    ol: "margin:0 0 16px;padding-left:24px;",
    li: "margin:0 0 6px;",
    h1: "margin:24px 0 12px;font-size:24px;line-height:1.3;",
    h2: "margin:24px 0 12px;font-size:20px;line-height:1.3;",
    h3: "margin:20px 0 8px;font-size:17px;line-height:1.4;",
    blockquote: `margin:0 0 16px;padding:0 0 0 14px;border-left:3px solid ${LINE};color:${MUTED};`,
    hr: `border:0;border-top:1px solid ${LINE};margin:24px 0;`,
};

const inlineStyles = (html: string) =>
    html
        .replace(/<(ul|ol|li|h1|h2|h3|blockquote|hr)(\s[^>]*)?>/gi, (tag, name: string, attrs: string | undefined) =>
            /\sstyle\s*=/i.test(attrs ?? "")
                ? tag
                : `<${name}${attrs ?? ""} style="${INLINE_STYLES[name.toLowerCase()]}">`,
        )
        .replace(/<p([^>]*)>\s*<\/p>/gi, "<p$1>&nbsp;</p>");

function prepareBody(html: string, brand: EmailBrand, format: EmailFormat): string {
    let used = false;
    return inlineStyles(
        html.replace(MARKER_BLOCK, () => {
            if (!brand.demoUrl || used) return "";
            used = true;
            return format === "branded" ? demoButton(brand, brand.demoUrl) : demoLink(brand, brand.demoUrl);
        }),
    );
}

const withSignature = (body: string, signatureHtml: string | undefined) =>
    signatureHtml?.trim()
        ? `${body}<div style="margin-top:20px;font-family:${FONT};font-size:14px;line-height:1.5;color:${INK};">${signatureHtml}</div>`
        : body;

const unsubscribeLine = (url: string) =>
    `<p style="margin-top:24px;font-size:12px;color:${MUTED}">If you’d rather not hear from us, <a href="${escapeHtml(url)}" style="color:${MUTED};">unsubscribe here</a>.</p>`;

const person = (a: { name: string; email: string }) =>
    a.name
        ? `<b>${escapeHtml(a.name)}</b> &lt;<a href="mailto:${escapeHtml(a.email)}">${escapeHtml(a.email)}</a>&gt;`
        : `<a href="mailto:${escapeHtml(a.email)}">${escapeHtml(a.email)}</a>`;

const when = (date: Date) =>
    new Intl.DateTimeFormat("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: QUOTE_TIMEZONE,
    }).format(date);

function bodyOf(html: string): string {
    const start = html.indexOf(BODY_START);
    const end = html.lastIndexOf(BODY_END);
    if (start >= 0 && end > start) return html.slice(start + BODY_START.length, end);
    if (!html.includes(LAYOUT_ATTR)) return html;
    const legacy =
        /line-height:1\.6;color:#1f2937;">([\s\S]*)<\/td><\/tr><\/table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;"><tr>/.exec(
            html,
        );
    return legacy?.[1] ?? html.replaceAll(LAYOUT_ATTR, "");
}

const cleanQuoted = (m: QuotedMessage) =>
    (m.outbound && m.html.includes(LAYOUT_ATTR) ? bodyOf(m.html) : m.html)
        .replaceAll(BODY_START, "")
        .replaceAll(BODY_END, "")
        .replace(/<(style|script|title|iframe|object|form)\b[\s\S]*?<\/\1>/gi, "")
        .replace(
            /<!doctype[^>]*>|<\/?(html|head|body|meta|link|base|title|script|iframe|object|embed|form)\b[^>]*>/gi,
            "",
        )
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/(href|src)\s*=\s*(["']?)\s*javascript:[^"'\s>]*\2/gi, '$1="#"')
        .replaceAll(LAYOUT_ATTR, "")
        .slice(0, MAX_QUOTE_CHARS);

function quoteBlock(quote: NonNullable<EmailParts["quote"]>): string {
    const m = quote.message;
    const content = cleanQuoted(m);
    if (quote.kind === "forward") {
        const line = (label: string, value: string) => (value ? `${label}: ${value}<br>` : "");
        return (
            `<div class="gmail_quote" style="margin-top:24px;"><div>---------- Forwarded message ---------<br>` +
            line("From", person(m.from)) +
            line("Date", when(m.sentAt)) +
            line("Subject", escapeHtml(m.subject)) +
            line("To", m.to.map(person).join(", ")) +
            line("Cc", m.cc.map(person).join(", ")) +
            `</div><br>${content}</div>`
        );
    }
    return (
        `<div class="gmail_quote" style="margin-top:24px;"><div style="color:${MUTED};">On ${when(m.sentAt)}, ${person(m.from)} wrote:</div>` +
        `<blockquote class="gmail_quote" style="margin:8px 0 0;border-left:2px solid #d1d5db;padding-left:12px;">${content}</blockquote></div>`
    );
}

const header = (brand: EmailBrand) => {
    const name = escapeHtml(company(brand));
    const height = brand.logoHeight ?? 32;
    return brand.logoUrl
        ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${name}" height="${height}" style="display:block;height:${height}px;width:auto;max-width:220px;border:0;font-family:${FONT};font-size:20px;font-weight:bold;color:${brand.brandColor};">`
        : `<span class="em-brand" style="font-family:${FONT};font-size:20px;line-height:28px;font-weight:bold;letter-spacing:-0.2px;color:${brand.brandColor};">${name}</span>`;
};

function footer(brand: EmailBrand, unsubscribeUrl?: string | null): string {
    const site = website(brand);
    const link = (url: string, text: string) =>
        `<a href="${escapeHtml(url)}" target="_blank" class="em-muted" style="color:${MUTED};text-decoration:underline;">${escapeHtml(text)}</a>`;
    const tagline = brand.tagline ?? "The AI-powered campus operating system";
    const first = [escapeHtml(company(brand)), escapeHtml(tagline)].filter(Boolean).join(" · ");
    const second = [link(site, hostOf(site)), brand.phone ? escapeHtml(brand.phone) : ""].filter(Boolean).join(" · ");
    return [
        first,
        second,
        brand.address ? escapeHtml(brand.address) : "",
        brand.footerNote ? escapeHtml(brand.footerNote) : "",
        unsubscribeUrl ? `If you’d rather not hear from us, ${link(unsubscribeUrl, "unsubscribe here")}.` : "",
    ]
        .filter(Boolean)
        .join("<br>");
}

const HEAD_STYLE =
    `<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">` +
    `<style>@media (max-width:620px){.em-pad{padding-left:20px!important;padding-right:20px!important}.em-outer{padding:0!important}}` +
    `@media (prefers-color-scheme:dark){.em-bg{background:#0b1220!important}.em-card{background:#111a2c!important;border-color:#24314a!important}.em-text,.em-text p,.em-text li,.em-text div,.em-text td{color:#e5e7eb!important}.em-text a{color:#7cc7fb!important}.em-brand{color:#ffffff!important}.em-muted{color:#9ca3af!important}}</style>`;

function brandedLayout(body: string, brand: EmailBrand, unsubscribeUrl?: string | null): string {
    return (
        `${HEAD_STYLE}<div ${LAYOUT_ATTR} class="em-bg" style="margin:0;padding:0;background:#f4f6f9;">` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="em-bg" style="background:#f4f6f9;"><tr><td align="center" class="em-outer" style="padding:28px 12px;">` +
        `<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="em-card" style="max-width:600px;background:#ffffff;border:1px solid ${LINE};border-top:3px solid ${brand.brandColor};border-radius:8px;border-collapse:separate;">` +
        `<tr><td align="left" class="em-pad" style="padding:24px 36px 0;">${header(brand)}</td></tr>` +
        `<tr><td align="left" class="em-pad em-text" style="padding:20px 36px 28px;font-family:${FONT};font-size:15px;line-height:1.65;color:${INK};">${BODY_START}${body}${BODY_END}</td></tr>` +
        `</table>` +
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;"><tr>` +
        `<td align="left" class="em-pad em-muted" style="padding:18px 36px 8px;font-family:${FONT};font-size:12px;line-height:1.7;color:${MUTED};">${footer(brand, unsubscribeUrl)}</td>` +
        `</tr></table>` +
        `<!--[if mso]></td></tr></table><![endif]-->` +
        `</td></tr></table></div>`
    );
}

export function renderEmail(bodyHtml: string, brand: EmailBrand, unsubscribeUrl?: string | null): string {
    if (bodyHtml.includes(LAYOUT_ATTR)) return bodyHtml;
    return brandedLayout(prepareBody(bodyHtml, brand, "branded"), brand, unsubscribeUrl);
}

export function composeEmail(parts: EmailParts, brand: EmailBrand): string {
    const nested = parts.body.includes(LAYOUT_ATTR);
    const signed = withSignature(parts.body.replaceAll(LAYOUT_ATTR, ""), parts.signatureHtml);
    const quoted = parts.quote ? quoteBlock(parts.quote) : "";
    if (parts.format === "branded" && !nested) {
        const html = renderEmail(signed, brand, parts.unsubscribeUrl);
        return quoted
            ? `${html}<div style="max-width:600px;margin:0 auto;font-family:${FONT};font-size:14px;line-height:1.5;color:${INK};">${quoted}</div>`
            : html;
    }
    return (
        `<div dir="ltr" style="font-family:${FONT};font-size:14px;line-height:1.6;color:${INK};">${BODY_START}` +
        `${prepareBody(signed, brand, "simple")}${BODY_END}</div>` +
        (parts.unsubscribeUrl ? unsubscribeLine(parts.unsubscribeUrl) : "") +
        (quoted
            ? `<div dir="ltr" style="font-family:${FONT};font-size:14px;line-height:1.5;color:${INK};">${quoted}</div>`
            : "")
    );
}
