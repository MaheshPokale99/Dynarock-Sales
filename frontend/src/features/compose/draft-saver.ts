import { api, ApiError } from "@/lib/api";
import { isBlankBody, type DraftBody } from "./compose-types";

export type DraftStatus = "idle" | "saving" | "saved" | "failed";

interface Backup {
    draftId: string | null;
    body: DraftBody;
    savedAt: number;
}

const SAVE_DELAY = 700;
const RETRY_DELAYS = [4_000, 10_000, 30_000];
const PREFIX = "dynarock.unsaved.";
const ORPHAN_AFTER = 20_000;

const keyPrefix = (userId: string) => `${PREFIX}${userId}.`;

export class DraftSaver {
    private status: DraftStatus;
    private readonly listeners = new Set<() => void>();
    private readonly key: string;
    private pending: DraftBody | null = null;
    private lastSaved = "";
    private timer: ReturnType<typeof setTimeout> | undefined;
    private running: Promise<void> | null = null;
    private failures = 0;
    private stopped = false;

    constructor(
        userId: string,
        public draftId: string | null,
    ) {
        this.key = `${keyPrefix(userId)}${crypto.randomUUID()}`;
        this.status = draftId ? "saved" : "idle";
    }

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    getStatus = () => this.status;

    private setStatus(status: DraftStatus) {
        if (this.status === status) return;
        this.status = status;
        this.listeners.forEach((l) => l());
    }

    update(body: DraftBody) {
        if (this.stopped || JSON.stringify(body) === this.lastSaved) return;
        this.pending = body;
        this.backup(body);
        this.schedule(SAVE_DELAY);
    }

    private backup(body: DraftBody) {
        try {
            const entry: Backup = { draftId: this.draftId, body, savedAt: Date.now() };
            window.localStorage.setItem(this.key, JSON.stringify(entry));
        } catch {
            return;
        }
    }

    private clearBackup() {
        try {
            window.localStorage.removeItem(this.key);
        } catch {
            return;
        }
    }

    private schedule(delay: number) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.flush(), delay);
    }

    flush = async (): Promise<void> => {
        clearTimeout(this.timer);
        if (this.running) await this.running;
        if (this.stopped || !this.pending) return;
        this.running = this.save(this.pending);
        await this.running;
        this.running = null;
    };

    private async save(body: DraftBody) {
        this.pending = null;
        if (!this.draftId && isBlankBody(body)) {
            this.clearBackup();
            return;
        }
        this.setStatus("saving");
        try {
            this.draftId = await saveToServer(this.draftId, body);
            this.lastSaved = JSON.stringify(body);
            this.failures = 0;
            if (!this.pending) {
                this.clearBackup();
                this.setStatus("saved");
            }
        } catch {
            this.pending ??= body;
            this.setStatus("failed");
            if (!this.stopped) this.schedule(RETRY_DELAYS[Math.min(this.failures++, RETRY_DELAYS.length - 1)]!);
        }
    }

    async finish(): Promise<string | null> {
        clearTimeout(this.timer);
        if (this.running) await this.running;
        this.stopped = true;
        this.pending = null;
        this.clearBackup();
        return this.draftId;
    }

    async discard() {
        const id = await this.finish();
        if (id) await api.drafts.remove(id).catch(() => undefined);
    }
}

async function saveToServer(draftId: string | null, body: DraftBody): Promise<string> {
    if (draftId) {
        try {
            return (await api.drafts.update(draftId, body)).id;
        } catch (e) {
            if (!(e instanceof ApiError && e.status === 404)) throw e;
        }
    }
    return (await api.drafts.create(body)).id;
}

export async function recoverDrafts(userId: string): Promise<{ draftId: string; body: DraftBody }[]> {
    const recovered: { draftId: string; body: DraftBody }[] = [];
    let keys: string[] = [];
    try {
        keys = Object.keys(window.localStorage).filter((k) => k.startsWith(keyPrefix(userId)));
    } catch {
        return recovered;
    }
    for (const key of keys) {
        try {
            const entry = JSON.parse(window.localStorage.getItem(key) ?? "null") as Backup | null;
            if (!entry || Date.now() - entry.savedAt < ORPHAN_AFTER) continue;
            if (isBlankBody(entry.body)) {
                window.localStorage.removeItem(key);
                continue;
            }
            const draftId = await saveToServer(entry.draftId, entry.body);
            window.localStorage.removeItem(key);
            recovered.push({ draftId, body: entry.body });
        } catch {
            continue;
        }
    }
    return recovered;
}
