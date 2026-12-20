import { Hono, type Context } from "hono";
import type { AppEnv } from "../../common/http/app-env.js";
import type { Models } from "../../database/models.js";
import type { ActivitiesRepository } from "../activities/activities.repository.js";
import { currentAuth, requireRole } from "../auth/auth.middleware.js";
import type { AutomationService } from "../automation/automation.service.js";
import type { KnowledgeService } from "../knowledge/knowledge.js";
import type { TemplatesService } from "../templates/templates.js";
import type { WorkspaceDoc } from "../workspace/workspace.model.js";
import type { ContentChanges } from "./content.types.js";

const ID = "global";
const CONTENT_VERSION = "2026-12-20";

interface Deps {
    models: Models;
    knowledge: KnowledgeService;
    templates: TemplatesService;
    automation: AutomationService;
    activities: ActivitiesRepository;
}

const size = (c: ContentChanges) => c.updated.length + c.added.length;

export class ContentService {
    constructor(private readonly deps: Deps) {}

    async status() {
        const doc = await this.deps.models.Workspace.findById(ID).select("contentVersion").lean<WorkspaceDoc>();
        if (doc?.contentVersion === CONTENT_VERSION) return { available: false, changes: null };
        const changes = await this.run(false);
        return { available: Object.values(changes).some((c) => size(c) > 0), changes };
    }

    async apply(userId: string) {
        const changes = await this.run(true);
        await this.markCurrent();
        await this.deps.activities.record({
            actor: { type: "user", userId },
            action: "content.updated",
            meta: {
                facts: size(changes.facts),
                templates: size(changes.templates),
                plans: size(changes.plans),
            },
        });
        return { available: false, changes };
    }

    async markCurrent() {
        await this.deps.models.Workspace.updateOne(
            { _id: ID },
            { $set: { contentVersion: CONTENT_VERSION } },
            { upsert: true, timestamps: false },
        );
    }

    private async run(apply: boolean) {
        return {
            facts: await this.deps.knowledge.updateFromSite(apply),
            templates: await this.deps.templates.updateStarters(apply),
            plans: await this.deps.automation.updateDefaultPlan(apply),
        };
    }
}

export class ContentController {
    constructor(private readonly service: ContentService) {}

    status = async (c: Context<AppEnv>) => c.json(await this.service.status());

    apply = async (c: Context<AppEnv>) => c.json(await this.service.apply(currentAuth(c).user.id));
}

export const createContentRoutes = (controller: ContentController) =>
    new Hono<AppEnv>()
        .get("/updates", requireRole("admin"), controller.status)
        .post("/updates", requireRole("admin"), controller.apply);
