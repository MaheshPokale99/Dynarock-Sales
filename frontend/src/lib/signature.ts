const MARK = "<p>--<br>";

export function stripLegacySignature(html: string) {
    const at = html.lastIndexOf(MARK);
    return at < 0 ? html : html.slice(0, at);
}

const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface SignatureDetails {
    name: string;
    designation: string;
    phone: string;
    email: string;
    company: string;
    websiteUrl: string;
    color: string;
}

export function professionalSignature(d: SignatureDetails): string {
    const site = d.websiteUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    const role = [d.designation, d.company].filter(Boolean).map(escapeHtml).join(", ");
    const contact = [
        d.phone ? escapeHtml(d.phone) : "",
        `<a href="mailto:${escapeHtml(d.email)}">${escapeHtml(d.email)}</a>`,
        site ? `<a href="${escapeHtml(d.websiteUrl)}">${escapeHtml(site)}</a>` : "",
    ].filter(Boolean);
    return [
        `<p>Kind regards,</p>`,
        `<p><strong><span style="color: ${d.color}">${escapeHtml(d.name)}</span></strong><br>${role}</p>`,
        `<p>${contact.join(" &nbsp;|&nbsp; ")}</p>`,
    ].join("");
}
