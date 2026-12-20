import type { Logger } from "./common/logger/logger.js";
import type { AppConfig } from "./config/env.js";
import { Database } from "./database/database.js";
import { createGmailApi } from "./integrations/gmail/gmail-client.js";
import { createGmailOAuth } from "./integrations/gmail/gmail-oauth.js";
import type { GmailApiFactory, GmailOAuth } from "./integrations/gmail/gmail.types.js";
import { createGeminiModel, type AiModel } from "./integrations/gemini/gemini.js";
import { AiController } from "./modules/ai/ai.http.js";
import { TemplatesController, TemplatesService } from "./modules/templates/templates.js";
import { AnalyticsController } from "./modules/analytics/analytics.http.js";
import { AnalyticsService } from "./modules/analytics/analytics.service.js";
import { AutomationController } from "./modules/automation/automation.http.js";
import { AutomationService } from "./modules/automation/automation.service.js";
import { AiService } from "./modules/ai/ai.service.js";
import { ContentController, ContentService } from "./modules/content/content.js";
import { KnowledgeController, KnowledgeService } from "./modules/knowledge/knowledge.js";
import { ActivitiesRepository } from "./modules/activities/activities.repository.js";
import { AuthController } from "./modules/auth/auth.controller.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { InvitesRepository } from "./modules/auth/invites.repository.js";
import { SessionsRepository } from "./modules/auth/sessions.repository.js";
import { ContactsController } from "./modules/contacts/contacts.http.js";
import { ContactsRepository } from "./modules/contacts/contacts.repository.js";
import { ContactsService } from "./modules/contacts/contacts.service.js";
import { DraftsController } from "./modules/drafts/drafts.js";
import { OrganizationsController } from "./modules/organizations/organizations.http.js";
import { OrganizationsRepository } from "./modules/organizations/organizations.repository.js";
import { OrganizationsService } from "./modules/organizations/organizations.service.js";
import { DraftsRepository } from "./modules/drafts/drafts.repository.js";
import { FilesController } from "./modules/files/files.routes.js";
import { FilesService } from "./modules/files/files.service.js";
import { Locks } from "./modules/locks/locks.js";
import { MailController } from "./modules/mail/mail.controller.js";
import { MailRepository } from "./modules/mail/mail.repository.js";
import { MailService } from "./modules/mail/mail.service.js";
import { MailSyncService } from "./modules/mail/mail-sync.service.js";
import { MailboxController } from "./modules/mailbox/mailbox.controller.js";
import { MailboxRepository } from "./modules/mailbox/mailbox.repository.js";
import { MailboxService } from "./modules/mailbox/mailbox.service.js";
import { SystemController } from "./modules/system/system.controller.js";
import { SystemService } from "./modules/system/system.service.js";
import { ActivitiesController } from "./modules/activities/activities.http.js";
import { RemindersController, RemindersService } from "./modules/reminders/reminders.js";
import { SearchController, SearchService } from "./modules/search/search.js";
import { WorkspaceController } from "./modules/workspace/workspace.http.js";
import { WorkspaceService } from "./modules/workspace/workspace.service.js";
import { UsersController } from "./modules/users/users.controller.js";
import { UsersRepository } from "./modules/users/users.repository.js";
import { UsersService } from "./modules/users/users.service.js";

export interface ContainerOverrides {
    database?: Database;
    now?: () => Date;
    gmailOAuth?: GmailOAuth;
    gmailApi?: GmailApiFactory;
    ai?: AiModel;
}

export type Container = ReturnType<typeof createContainer>;

// Composition root: builds and wires every repository, service and controller.
export function createContainer(config: AppConfig, logger: Logger, overrides: ContainerOverrides = {}) {
    const database = overrides.database ?? Database.create(config.mongoUri);
    const { models } = database;
    const now = overrides.now;

    const repositories = {
        users: new UsersRepository(models),
        sessions: new SessionsRepository(models),
        invites: new InvitesRepository(models),
        activities: new ActivitiesRepository(models),
        mailboxes: new MailboxRepository(models),
        mail: new MailRepository(models),
        drafts: new DraftsRepository(models),
        contacts: new ContactsRepository(models),
        organizations: new OrganizationsRepository(models),
    };

    const knowledge = new KnowledgeService(models);
    const templates = new TemplatesService(models);
    const locks = new Locks(models);
    const workspace = new WorkspaceService({ models, activities: repositories.activities, config });
    const contacts = new ContactsService({ ...repositories, workspace, now });
    const organizations = new OrganizationsService({ ...repositories, contactsService: contacts });
    const auth = new AuthService({ ...repositories, config: config.auth, now });
    const users = new UsersService({ ...repositories, config, now });
    const mailbox = new MailboxService({
        ...repositories,
        oauth: overrides.gmailOAuth ?? createGmailOAuth(config.gmail),
        createApi: overrides.gmailApi ?? createGmailApi,
        config: { ...config.gmail, appUrl: config.appUrl },
        logger,
    });
    const sync = new MailSyncService({
        mail: repositories.mail,
        mailbox,
        locks,
        contacts,
        logger,
        lockTtlMs: Math.max(config.gmail.syncIntervalMs * 2, 120_000),
    });
    const files = new FilesService(database.connection);
    const mail = new MailService({
        ...repositories,
        contacts,
        sync,
        mailbox,
        files,
        workspace,
        logger,
        now,
    });
    const ai = new AiService({
        ...repositories,
        model: overrides.ai ?? createGeminiModel(config.gemini),
        models,
        knowledge,
        mailService: mail,
        workspace,
        logger,
        now,
    });
    const automation = new AutomationService({
        ...repositories,
        models,
        mailService: mail,
        files,
        ai,
        locks,
        config: { apiUrl: config.apiUrl, encryptionKey: config.gmail.encryptionKey },
        logger,
        now,
    });
    sync.addInboundHook((threadId, messageId) => automation.onInbound(threadId, messageId));
    sync.addBounceHook((threadId, emails) => automation.onBounce(threadId, emails));
    sync.addInboundHook((threadId, messageId) => ai.enqueueInbound(threadId, messageId));
    const content = new ContentService({ ...repositories, models, knowledge, templates, automation });
    const system = new SystemService(database, config);

    const cookie = { secure: config.auth.cookieSecure };

    return {
        config,
        logger,
        database,
        repositories,
        services: {
            auth,
            users,
            mailbox,
            sync,
            mail,
            files,
            contacts,
            organizations,
            knowledge,
            ai,
            automation,
            templates,
            workspace,
            content,
        },
        cookie,
        controllers: {
            auth: new AuthController(auth, { ...cookie, trustProxy: config.rateLimit.trustProxy }),
            users: new UsersController(users),
            mailbox: new MailboxController(mailbox),
            mail: new MailController(mail, sync, config.gmail.manualSyncCooldownMs),
            drafts: new DraftsController(repositories.drafts),
            files: new FilesController(files),
            contacts: new ContactsController(contacts),
            organizations: new OrganizationsController(organizations),
            knowledge: new KnowledgeController(knowledge),
            ai: new AiController(ai),
            automation: new AutomationController(automation),
            templates: new TemplatesController(templates),
            workspace: new WorkspaceController(workspace),
            content: new ContentController(content),
            reminders: new RemindersController(new RemindersService(models, repositories.activities, now)),
            search: new SearchController(new SearchService(models, (emails) => contacts.namesByEmail(emails))),
            activities: new ActivitiesController(repositories.activities),
            analytics: new AnalyticsController(
                new AnalyticsService(models, now, (emails) => contacts.namesByEmail(emails)),
            ),
            system: new SystemController(system),
        },
    };
}
