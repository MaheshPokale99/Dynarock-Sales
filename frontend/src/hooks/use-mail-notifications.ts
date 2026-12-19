"use client";

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useReminders } from "@/hooks/use-reminders";
import { api, type Preferences, type Thread } from "@/lib/api";
import { displayName } from "@/lib/mail-format";
import {
    inQuietHours,
    openInApp,
    playSound,
    resumeAudio,
    showSystemNotification,
    useNotificationsEnabled,
} from "@/lib/mail-notifications";
import { useSuggestionCounts } from "./use-ai";
import { useScheduledCounts } from "./use-automation";
import { useThreadCounts } from "./use-mail";

type Cursor = Record<string, { at: string; bounced: boolean }>;
interface Alert {
    title: string;
    body: string;
    url: string;
    private: string;
}

const cursorKey = (userId: string) => `dynarock.mailNotifications.seen.${userId}`;
const reminderKey = (userId: string) => `dynarock.reminders.notified.${userId}`;

function load<T>(key: string): T | null {
    try {
        const raw = window.localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
    } catch {
        return null;
    }
}

function save(key: string, value: unknown) {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        return;
    }
}

function mailAlerts(threads: Thread[], seen: Cursor | null, preferences: Preferences) {
    const next: Cursor = { ...seen };
    const alerts: Alert[] = [];
    for (const t of threads) {
        if (!t.lastInboundAt) continue;
        const old = next[t.id];
        const bounced = t.latestIntent === "bounce";
        const fresh = seen !== null && t.unread && (!old || old.at < t.lastInboundAt);
        const lateBounce = Boolean(old && bounced && !old.bounced);
        const who = t.participants[0] ? displayName(t.participants[0]) : "A contact";
        const url = `/inbox?t=${encodeURIComponent(t.id)}&f=all`;
        if (bounced && (fresh || lateBounce)) {
            if (preferences.notifyBounces)
                alerts.push({
                    title: "Email bounced",
                    body: t.subject,
                    private: "An email couldn’t be delivered",
                    url,
                });
        } else if (fresh && t.lastOutboundAt) {
            if (preferences.notifyReplies)
                alerts.push({ title: `${who} replied`, body: t.subject, private: "A client replied", url });
        } else if (fresh && preferences.notifyNewMail) {
            alerts.push({ title: `New email from ${who}`, body: t.subject, private: "You have a new email", url });
        }
        next[t.id] = { at: t.lastInboundAt, bounced };
    }
    const trimmed = Object.fromEntries(
        Object.entries(next)
            .sort((a, b) => b[1].at.localeCompare(a[1].at))
            .slice(0, 300),
    );
    return { alerts, next: trimmed };
}

function useIncrease(value: number | undefined, onIncrease: (value: number) => void) {
    const last = useRef<number | undefined>(undefined);
    const handler = useRef(onIncrease);
    useEffect(() => {
        handler.current = onIncrease;
    });
    useEffect(() => {
        const before = last.current;
        last.current = value;
        if (value !== undefined && before !== undefined && value > before) handler.current(value);
    }, [value]);
}

export function useMailNotifications(userId: string, preferences: Preferences) {
    const enabled = useNotificationsEnabled();
    const { data: counts } = useThreadCounts();
    const { data: approvals } = useSuggestionCounts();
    const { data: scheduled } = useScheduledCounts();
    const { data: reminders } = useReminders({ scope: "mine", done: "false" });
    const version = counts?.version ?? null;

    const prefs = useRef(preferences);
    useEffect(() => {
        prefs.current = preferences;
    });

    const announce = useCallback((alerts: Alert[]) => {
        if (alerts.length === 0) return;
        const p = prefs.current;
        const quiet = inQuietHours(p);
        const many: Alert = {
            title: `${alerts.length} new updates`,
            private: `${alerts.length} new updates`,
            body: "Open the inbox to see them.",
            url: "/inbox?f=unread",
        };
        for (const alert of alerts.length > 3 ? [many] : alerts) {
            const title = p.notifyPreview ? alert.title : alert.private;
            const body = p.notifyPreview ? alert.body : "";
            toast.info(title, {
                description: body || undefined,
                action: { label: "Open", onClick: () => openInApp(alert.url) },
            });
            if (!quiet) void showSystemNotification({ title, body, url: alert.url });
        }
        if (!quiet) void playSound(p.notifySound);
    }, []);

    useEffect(() => {
        if (!enabled || !version) return;
        let cancelled = false;
        void api.threads
            .list({ folder: "all" })
            .then((page) => {
                if (cancelled) return;
                const { alerts, next } = mailAlerts(page.threads, load<Cursor>(cursorKey(userId)), prefs.current);
                save(cursorKey(userId), next);
                announce(alerts);
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [enabled, version, userId, announce]);

    useIncrease(approvals?.pending, (pending) => {
        if (!enabled || !preferences.notifyApprovals) return;
        announce([
            {
                title: "AI reply ready to review",
                private: "AI reply ready to review",
                body: `${pending} waiting in Approvals`,
                url: "/approvals",
            },
        ]);
    });

    useIncrease(scheduled ? scheduled.held + scheduled.failed : undefined, () => {
        if (!enabled || !preferences.notifyFollowUps) return;
        announce([
            {
                title: "A scheduled email needs attention",
                private: "A scheduled email needs attention",
                body: "It was held or couldn’t be sent.",
                url: "/follow-ups?tab=attention",
            },
        ]);
    });

    useEffect(() => {
        if (!enabled || !reminders?.length) return;
        const check = () => {
            if (!prefs.current.notifyFollowUps) return;
            const now = Date.now();
            const done = new Set(load<string[]>(reminderKey(userId)) ?? []);
            const due = reminders.filter((r) => {
                const at = Date.parse(r.dueAt);
                return at <= now && at > now - 86_400_000 && !done.has(r.id + r.dueAt);
            });
            if (due.length === 0) return;
            for (const r of due) done.add(r.id + r.dueAt);
            save(reminderKey(userId), [...done].slice(-200));
            announce(
                due.map((r) => ({
                    title: `Reminder: ${r.title}`,
                    private: "You have a reminder due",
                    body: r.contact?.name ?? "",
                    url: r.contact
                        ? `/contacts/${r.contact.id}`
                        : r.threadId
                          ? `/inbox?f=all&t=${r.threadId}`
                          : "/dashboard",
                })),
            );
        };
        check();
        const timer = setInterval(check, 30_000);
        return () => clearInterval(timer);
    }, [enabled, reminders, userId, announce]);

    useEffect(() => {
        if (!enabled) return;
        const resume = () => void resumeAudio();
        window.addEventListener("pointerdown", resume, { once: true });
        return () => window.removeEventListener("pointerdown", resume);
    }, [enabled]);
}
