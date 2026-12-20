"use client";

import { History } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { OptionSelect } from "@/components/common/option-select";
import { EmptyState, ErrorState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useTeam } from "@/hooks/use-team";
import { useActivityLog } from "@/hooks/use-workspace";
import { errorMessage, type AuditEntry, type ContactStage } from "@/lib/api";
import { formatDate, formatTime, formatWeekday } from "@/lib/format";
import { STAGE_LABELS, STOP_REASONS } from "@/lib/labels";
import { SettingsGroup, SettingsSection } from "./setting-row";

const ANY = "any";

const AREAS = [
    { value: ANY, label: "All activity" },
    { value: "user", label: "People and sign-ins" },
    { value: "email", label: "Emails" },
    { value: "followup", label: "Follow-ups" },
    { value: "contact", label: "Contacts" },
    { value: "organization", label: "Colleges" },
    { value: "ai", label: "AI" },
    { value: "reminder", label: "Reminders" },
    { value: "mailbox", label: "Mailbox" },
    { value: "workspace", label: "Workspace settings" },
];

const TEXT: Record<string, string> = {
    "user.bootstrapped": "First admin account created",
    "user.invited": "Invited a team member",
    "user.invite_resent": "Sent an invite again",
    "user.joined": "Joined the team",
    "user.updated": "Updated a team member",
    "user.disabled": "Disabled an account",
    "user.enabled": "Enabled an account",
    "user.password_changed": "Changed their password",
    "auth.login": "Signed in",
    "mailbox.connected": "Connected the mailbox",
    "mailbox.disconnected": "Disconnected the mailbox",
    "email.sent": "Sent an email",
    "email.received": "Email received",
    "email.undone": "Undid a send",
    "contact.created": "Added a contact",
    "contact.updated": "Updated a contact",
    "contact.imported": "Imported contacts",
    "contact.deleted": "Deleted a contact",
    "contact.bounced": "Email to a contact bounced",
    "contact.merged": "Merged two contacts",
    "contact.note": "Added a note",
    "contact.unsubscribed": "Contact unsubscribed",
    "organization.created": "Added a college",
    "organization.updated": "Updated a college",
    "ai.reply_suggested": "AI drafted a reply",
    "ai.suggestion_sent": "Sent an AI reply",
    "ai.suggestion_rejected": "Rejected an AI reply",
    "followup.enrolled": "Started follow-ups",
    "followup.stopped": "Follow-ups stopped",
    "followup.scheduled": "Follow-up scheduled",
    "followup.sent": "Follow-up sent",
    "followup.cancelled": "Cancelled a follow-up",
    "followup.edited": "Edited a follow-up",
    "followup.approved": "Approved a held follow-up",
    "followup.sent_now": "Sent a follow-up early",
    "followup.paused": "Paused follow-ups",
    "followup.resumed": "Resumed follow-ups",
    "workspace.updated": "Changed workspace settings",
    "content.updated": "Updated facts and templates from dynarock.in",
    "automation.updated": "Changed automation settings",
    "reminder.created": "Set a reminder",
    "reminder.completed": "Completed a reminder",
};

function detail({ action, meta }: AuditEntry): string {
    if (action === "followup.stopped") return STOP_REASONS[meta.reason as keyof typeof STOP_REASONS] ?? "";
    if (action === "contact.stage_changed") return String(meta.reason ?? "");
    if (action === "contact.imported")
        return `${String(meta.created ?? 0)} added, ${String(meta.updated ?? 0)} updated`;
    if (Array.isArray(meta.fields)) return (meta.fields as unknown[]).map(String).join(", ").replace(/\./g, " ");
    for (const key of ["title", "name", "email", "reason"]) if (typeof meta[key] === "string") return meta[key];
    return "";
}

function headline({ action, meta }: AuditEntry): string {
    if (action === "followup.stopped") return STOP_REASONS[meta.reason as keyof typeof STOP_REASONS] ?? "";
    if (action === "contact.stage_changed")
        return `Moved a contact from ${STAGE_LABELS[meta.from as ContactStage] ?? "?"} to ${STAGE_LABELS[meta.to as ContactStage] ?? "?"}`;
    return TEXT[action] ?? action;
}

export function ActivitySection() {
    const { data: team } = useTeam();
    const [userId, setUserId] = useState(ANY);
    const [area, setArea] = useState(ANY);
    const log = useActivityLog({
        userId: userId === ANY ? undefined : userId,
        area: area === ANY ? undefined : area,
    });
    const names = new Map((team ?? []).map((m) => [m.id, m.name]));
    const items = log.data?.pages.flatMap((p) => p.items) ?? [];

    return (
        <SettingsSection title="Activity log" description="Who did what, newest first. Entries can’t be edited.">
            <div className="flex flex-wrap gap-2">
                <OptionSelect
                    label="Person"
                    className="w-48"
                    value={userId}
                    onChange={setUserId}
                    options={[
                        { value: ANY, label: "Everyone" },
                        ...(team ?? []).map((m) => ({ value: m.id, label: m.name })),
                    ]}
                />
                <OptionSelect label="Area" className="w-48" value={area} onChange={setArea} options={AREAS} />
            </div>
            {log.isError ? (
                <ErrorState message={errorMessage(log.error)} onRetry={() => void log.refetch()} />
            ) : log.isPending ? (
                <Skeleton className="h-80 rounded-lg" />
            ) : items.length === 0 ? (
                <EmptyState icon={History} title="Nothing recorded" description="Try another person or area." />
            ) : (
                <SettingsGroup
                    footer={
                        log.hasNextPage && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => void log.fetchNextPage()}
                                disabled={log.isFetchingNextPage}
                            >
                                {log.isFetchingNextPage && <Spinner data-icon="inline-start" />}
                                Show older activity
                            </Button>
                        )
                    }
                >
                    {items.map((entry) => {
                        const actor =
                            entry.actor.type === "ai"
                                ? "AI"
                                : entry.actor.userId
                                  ? (names.get(entry.actor.userId) ?? "Former member")
                                  : "System";
                        const more = detail(entry);
                        const href = entry.threadId
                            ? `/inbox?f=all&t=${entry.threadId}`
                            : entry.contactId
                              ? `/contacts/${entry.contactId}`
                              : null;
                        return (
                            <div
                                key={entry.id}
                                className="grid gap-x-4 px-4 py-2 text-sm sm:grid-cols-[8.5rem_9rem_minmax(0,1fr)_auto]"
                            >
                                <time dateTime={entry.createdAt} className="text-xs leading-5 text-muted-foreground">
                                    {formatWeekday(entry.createdAt)} {formatDate(entry.createdAt, "short")},{" "}
                                    {formatTime(entry.createdAt)}
                                </time>
                                <span className="truncate font-medium">{actor}</span>
                                <span className="min-w-0">
                                    {headline(entry)}
                                    {more && <span className="text-muted-foreground"> · {more}</span>}
                                </span>
                                {href && (
                                    <Link href={href} className="text-info hover:underline">
                                        Open
                                    </Link>
                                )}
                            </div>
                        );
                    })}
                </SettingsGroup>
            )}
        </SettingsSection>
    );
}
