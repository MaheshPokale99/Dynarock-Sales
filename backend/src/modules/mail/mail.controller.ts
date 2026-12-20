import type { Context } from "hono";
import type { AppEnv } from "../../common/http/app-env.js";
import { download } from "../../common/http/download.js";
import { parseBody, parseParams, parseQuery } from "../../common/http/request.js";
import { idParams } from "../../common/http/schemas.js";
import { currentAuth } from "../auth/auth.middleware.js";
import { attachmentParams, bulkThreadsBody, listQuery, recipientsQuery, updateThreadBody } from "./mail.schema.js";
import type { MailService } from "./mail.service.js";
import type { MailSyncService } from "./mail-sync.service.js";

export class MailController {
    constructor(
        private readonly service: MailService,
        private readonly sync: MailSyncService,
        private readonly syncCooldownMs: number,
    ) {}

    list = async (c: Context<AppEnv>) => c.json(await this.service.list(currentAuth(c).user, parseQuery(c, listQuery)));

    counts = async (c: Context<AppEnv>) => c.json(await this.service.counts(currentAuth(c).user));

    detail = async (c: Context<AppEnv>) =>
        c.json(await this.service.detail(currentAuth(c).user, parseParams(c, idParams).id));

    update = async (c: Context<AppEnv>) => {
        const { id } = parseParams(c, idParams);
        return c.json(await this.service.update(currentAuth(c).user, id, await parseBody(c, updateThreadBody)));
    };

    updateMany = async (c: Context<AppEnv>) => {
        const { ids, patch } = await parseBody(c, bulkThreadsBody);
        return c.json(await this.service.updateMany(currentAuth(c).user, ids, patch));
    };

    attachment = async (c: Context<AppEnv>) => {
        const { id, index } = parseParams(c, attachmentParams);
        return download(c, await this.service.attachment(id, index));
    };

    recipients = async (c: Context<AppEnv>) => c.json(await this.service.recipients(parseQuery(c, recipientsQuery).q));

    syncNow = async (c: Context<AppEnv>) =>
        c.json((await this.sync.syncNow({ minIntervalMs: this.syncCooldownMs })) ?? { added: 0, skipped: true });
}
