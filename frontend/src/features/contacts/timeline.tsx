import {
    ArrowRight,
    Ban,
    CalendarCheck,
    CalendarPlus,
    Inbox,
    Merge,
    Pencil,
    Repeat2,
    Send,
    Sparkles,
    StickyNote,
    UserPlus,
    type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { FlatCard } from "@/components/common/flat-card";
import { StageBadge } from "@/components/common/stage-badge";
import type { Activity, ContactStage } from "@/lib/api";
import { STOP_REASONS } from "@/lib/labels";
import { fullTime, listTime } from "@/lib/mail-format";

const SIMPLE: Record<string, { icon: LucideIcon; text: (who: string) => string }> = {
    "email.sent": { icon: Send, text: (who) => `${who} sent an email` },
    "email.received": { icon: Inbox, text: () => "They replied" },
    "contact.imported": { icon: UserPlus, text: (who) => `${who} imported this contact` },
    "contact.bounced": { icon: Ban, text: () => "An email to them bounced" },
    "contact.merged": { icon: Merge, text: (who) => `${who} merged a duplicate into this contact` },
    "contact.unsubscribed": { icon: Ban, text: () => "They asked not to be emailed" },
    "followup.enrolled": { icon: Repeat2, text: (who) => `${who} started follow-ups` },
    "followup.scheduled": { icon: Repeat2, text: () => "The next follow-up was scheduled" },
    "followup.cancelled": { icon: Repeat2, text: (who) => `${who} cancelled a scheduled email` },
    "followup.edited": { icon: Pencil, text: (who) => `${who} edited a scheduled email` },
    "followup.approved": { icon: Repeat2, text: (who) => `${who} approved a held follow-up` },
    "followup.sent_now": { icon: Send, text: (who) => `${who} sent a scheduled email early` },
    "email.undone": { icon: Ban, text: (who) => `${who} took back an email before it was sent` },
    "followup.sent": { icon: Repeat2, text: () => "A follow-up was sent automatically" },
    "followup.paused": { icon: Repeat2, text: (who) => `${who} paused follow-ups` },
    "followup.resumed": { icon: Repeat2, text: (who) => `${who} resumed follow-ups` },
    "ai.reply_suggested": { icon: Sparkles, text: () => "AI drafted a reply" },
    "ai.suggestion_sent": { icon: Sparkles, text: (who) => `${who} sent an AI reply` },
    "ai.suggestion_rejected": { icon: Sparkles, text: (who) => `${who} rejected an AI reply` },
    "reminder.created": { icon: CalendarPlus, text: (who) => `${who} set a reminder` },
    "reminder.completed": { icon: CalendarCheck, text: (who) => `${who} completed a reminder` },
};

function describe(a: Activity, who: string): { icon: LucideIcon; text: React.ReactNode; body?: string } {
    const m = a.meta;
    switch (a.action) {
        case "contact.created":
            return {
                icon: UserPlus,
                text:
                    m.source === "manual"
                        ? `${who} added this contact`
                        : `Added by itself from ${m.source === "inbound" ? "their email" : "an email we sent"}`,
            };
        case "contact.stage_changed":
            return {
                icon: ArrowRight,
                text: (
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                        {m.automatic ? "Moved automatically" : `${who} moved them`}
                        <StageBadge stage={m.from as ContactStage} />
                        <ArrowRight className="size-3 text-muted-foreground" aria-label="to" />
                        <StageBadge stage={m.to as ContactStage} />
                    </span>
                ),
                body: typeof m.reason === "string" ? m.reason : undefined,
            };
        case "contact.updated":
            return {
                icon: Pencil,
                text: `${who} updated ${(m.fields as string[] | undefined)?.join(", ").replace(/Id\b/g, "") ?? "details"}`,
            };
        case "followup.stopped": {
            const reason = STOP_REASONS[m.reason as keyof typeof STOP_REASONS];
            return { icon: Repeat2, text: reason ? `Follow-ups stopped because ${reason}` : "Follow-ups stopped" };
        }
        case "contact.note":
            return { icon: StickyNote, text: `${who} added a note`, body: String(m.text ?? "") };
        default: {
            const known = SIMPLE[a.action];
            return {
                icon: known?.icon ?? Pencil,
                text: known?.text(who) ?? a.action.replace(/[._]/g, " "),
                body:
                    typeof m.title === "string"
                        ? m.title
                        : typeof m.reason === "string" && m.reason
                          ? m.reason
                          : undefined,
            };
        }
    }
}

export function Timeline({ activities, teamNames }: { activities: Activity[]; teamNames: Map<string, string> }) {
    if (activities.length === 0) return <p className="text-sm text-muted-foreground">Nothing yet.</p>;
    return (
        <FlatCard>
            <ol className="px-4 py-3">
                {activities.map((a, i) => {
                    const who = a.actor.userId ? (teamNames.get(a.actor.userId) ?? "A former member") : "The system";
                    const { icon: Icon, text, body } = describe(a, who);
                    return (
                        <li key={a.id} className="relative flex gap-3 pb-4 last:pb-0">
                            {i < activities.length - 1 && (
                                <span className="absolute top-7 bottom-0 left-3 w-px bg-border" aria-hidden />
                            )}
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted">
                                <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                            </span>
                            <div className="min-w-0 flex-1 pt-0.5">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                                    <span>{text}</span>
                                    <time
                                        dateTime={a.createdAt}
                                        title={fullTime(a.createdAt)}
                                        className="text-xs text-muted-foreground"
                                    >
                                        {listTime(a.createdAt)}
                                    </time>
                                </div>
                                {body && (
                                    <p className="mt-1 rounded-md bg-muted/60 px-2.5 py-1.5 text-sm whitespace-pre-wrap">
                                        {body}
                                    </p>
                                )}
                                {a.threadId && (
                                    <Link
                                        href={`/inbox?f=all&t=${a.threadId}`}
                                        className="text-xs text-info hover:underline"
                                    >
                                        Open conversation
                                    </Link>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ol>
        </FlatCard>
    );
}
