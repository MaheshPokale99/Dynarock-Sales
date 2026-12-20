import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../common/http/app-env.js";
import { parseQuery } from "../../common/http/request.js";
import type { Models } from "../../database/models.js";
import { currentAuth, requireAuth } from "../auth/auth.middleware.js";
import type { ContactDoc } from "../contacts/contact.model.js";
import { escapeRegex } from "../contacts/contacts.repository.js";
import { unnamedEmails, withNames } from "../mail/mail.dto.js";
import type { ThreadDoc } from "../mail/mail.model.js";
import { isUnreadFor, type Viewer } from "../mail/read-state.js";
import type { OrganizationDoc } from "../organizations/organization.model.js";
import type { TemplateDoc } from "../templates/templates.js";

const LIMIT = 6;
const query = z.object({ q: z.string().trim().min(2).max(100) });

export class SearchService {
    constructor(
        private readonly models: Models,
        private readonly namesByEmail: (emails: string[]) => Promise<Map<string, string>>,
    ) {}

    async search(viewer: Viewer, q: string) {
        const rx = new RegExp(escapeRegex(q), "i");
        const [threads, contacts, organizations, templates] = await Promise.all([
            this.models.Thread.find({
                $or: [{ subject: rx }, { "participants.email": rx }, { "participants.name": rx }, { snippet: rx }],
            })
                .sort({ lastMessageAt: -1 })
                .limit(LIMIT)
                .select("subject participants lastMessageAt lastInboundAt unread readBy unreadBy")
                .lean<ThreadDoc[]>(),
            this.models.Contact.find({ $or: [{ name: rx }, { email: rx }, { designation: rx }, { phone: rx }] })
                .sort({ updatedAt: -1 })
                .limit(LIMIT)
                .select("name email designation stage")
                .lean<ContactDoc[]>(),
            this.models.Organization.find({ $or: [{ name: rx }, { domain: rx }, { city: rx }] })
                .sort({ name: 1 })
                .limit(LIMIT)
                .select("name city domain")
                .lean<OrganizationDoc[]>(),
            this.models.Template.find({ $or: [{ name: rx }, { subject: rx }] })
                .sort({ usageCount: -1 })
                .limit(LIMIT)
                .select("name subject")
                .lean<TemplateDoc[]>(),
        ]);
        const names = await this.namesByEmail(unnamedEmails(threads.flatMap((t) => t.participants)));
        return {
            threads: threads.map((t) => ({
                id: t._id.toHexString(),
                subject: t.subject,
                participants: withNames(t.participants.slice(0, 3), names),
                lastMessageAt: t.lastMessageAt,
                unread: isUnreadFor(t, viewer),
            })),
            contacts: contacts.map((c) => ({
                id: c._id.toHexString(),
                name: c.name,
                email: c.email,
                designation: c.designation,
                stage: c.stage,
            })),
            organizations: organizations.map((o) => ({
                id: o._id.toHexString(),
                name: o.name,
                city: o.city,
                domain: o.domain,
            })),
            templates: templates.map((t) => ({ id: t._id.toHexString(), name: t.name, subject: t.subject })),
        };
    }
}

export class SearchController {
    constructor(private readonly service: SearchService) {}

    search = async (c: Context<AppEnv>) =>
        c.json(await this.service.search(currentAuth(c).user, parseQuery(c, query).q));
}

export const createSearchRoutes = (controller: SearchController) =>
    new Hono<AppEnv>().get("/", requireAuth, controller.search);
