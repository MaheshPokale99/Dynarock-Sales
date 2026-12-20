import { Hono } from "hono";
import type { AppEnv } from "../../common/http/app-env.js";
import type { Container } from "../../container.js";
import { currentAuth, requireAuth } from "../auth/auth.middleware.js";

export const createPulseRoutes = ({ mail, mailbox, ai, automation }: Container["services"]) =>
    new Hono<AppEnv>().get("/pulse", requireAuth, async (c) => {
        const [threads, status, pending, scheduled] = await Promise.all([
            mail.counts(currentAuth(c).user),
            mailbox.status(),
            ai.pendingCount(),
            automation.counts(),
        ]);
        return c.json({ threads, mailbox: status, approvals: { pending }, scheduled });
    });
