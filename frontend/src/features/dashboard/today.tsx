"use client";

import { Bell, CalendarClock, Check, Mail, Reply, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { FlatCard, FlatCardHeader, RowItem } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { IntentBadge } from "@/components/common/intent-badge";
import { ErrorState } from "@/components/common/page-header";
import { Item } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { useToday } from "@/hooks/use-analytics";
import { useReminders, useUpdateReminder } from "@/hooks/use-reminders";
import { errorMessage } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { displayName } from "@/lib/mail-format";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

function Action({
    icon: Icon,
    count,
    label,
    href,
    urgent,
}: {
    icon: LucideIcon;
    count: number;
    label: string;
    href: string;
    urgent?: boolean;
}) {
    return (
        <Item
            variant="outline"
            render={<Link href={href} />}
            className="flex-nowrap gap-3 bg-card hover:border-info/50"
        >
            <Icon
                className={cn(
                    "size-5 shrink-0 text-muted-foreground",
                    count > 0 && (urgent ? "text-warning" : "text-info"),
                )}
                aria-hidden
            />
            <span className="min-w-0">
                <span
                    className={cn(
                        "block text-lg leading-6 font-semibold tabular-nums",
                        !count && "text-muted-foreground",
                    )}
                >
                    {count}
                </span>
                <span className="block text-xs text-muted-foreground">{label}</span>
            </span>
        </Item>
    );
}

export function TodayPanel() {
    const today = useToday();
    const reminders = useReminders({ scope: "mine", done: "false" });
    const update = useUpdateReminder();

    if (today.isError) return <ErrorState message={errorMessage(today.error)} onRetry={() => void today.refetch()} />;
    if (today.isPending) return <Skeleton className="h-56 rounded-lg" />;
    const t = today.data;
    const due = (reminders.data ?? []).slice(0, 6);

    return (
        <section aria-label="Today" className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
                <Action
                    icon={Reply}
                    count={t.needsReply}
                    label="Waiting for our reply"
                    href="/inbox?f=needs_reply"
                    urgent
                />
                <Action icon={Mail} count={t.unread} label="Unread" href="/inbox?f=unread" />
                <Action icon={Sparkles} count={t.approvals} label="AI replies to approve" href="/approvals" />
                <Action
                    icon={CalendarClock}
                    count={t.followUps.dueToday}
                    label="Follow-ups due today"
                    href="/follow-ups"
                />
                <Action
                    icon={TriangleAlert}
                    count={t.followUps.held + t.followUps.failed}
                    label="Held or not sent"
                    href="/follow-ups?tab=attention"
                    urgent
                />
                <Action
                    icon={Bell}
                    count={t.reminders.overdue + t.reminders.today}
                    label={t.reminders.overdue ? `Reminders, ${t.reminders.overdue} overdue` : "Reminders today"}
                    href="#reminders"
                    urgent={t.reminders.overdue > 0}
                />
            </div>
            <div className="grid gap-3 lg:grid-cols-[3fr_2fr]">
                <FlatCard className="min-w-0">
                    <FlatCardHeader title="Longest waiting for our reply" />
                    {t.waiting.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-muted-foreground">Everyone has an answer.</p>
                    ) : (
                        <ul className="divide-y">
                            {t.waiting.map((w) => (
                                <li key={w.id}>
                                    <RowItem render={<Link href={`/inbox?f=needs_reply&t=${w.id}`} />} className="py-2">
                                        <span className="w-32 shrink-0 truncate font-medium sm:w-36">
                                            {w.participants[0] ? displayName(w.participants[0]) : "Client"}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                            {w.subject}
                                        </span>
                                        {w.intent && (
                                            <span className="max-sm:hidden">
                                                <IntentBadge intent={w.intent} />
                                            </span>
                                        )}
                                        <span className="shrink-0 text-xs text-muted-foreground">
                                            {timeAgo(w.lastMessageAt)}
                                        </span>
                                    </RowItem>
                                </li>
                            ))}
                        </ul>
                    )}
                </FlatCard>
                <FlatCard id="reminders" className="min-w-0 scroll-mt-4">
                    <FlatCardHeader title="Your reminders" />
                    {due.length === 0 ? (
                        <p className="px-4 py-6 text-sm text-muted-foreground">
                            None set. Add one from a contact or a conversation.
                        </p>
                    ) : (
                        <ul className="divide-y">
                            {due.map((r) => (
                                <li key={r.id} className="flex items-center gap-2 py-1.5 pr-2 pl-4 text-sm">
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate">{r.title}</div>
                                        <div
                                            className={cn(
                                                "truncate text-xs text-muted-foreground",
                                                r.overdue && "text-destructive",
                                            )}
                                        >
                                            {r.overdue ? "Overdue, " : ""}
                                            {whenLabel(r.dueAt)}
                                            {r.contact && (
                                                <>
                                                    {" · "}
                                                    <Link
                                                        href={`/contacts/${r.contact.id}`}
                                                        className="text-info hover:underline"
                                                    >
                                                        {r.contact.name}
                                                    </Link>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <IconButton
                                        label="Mark as done"
                                        onClick={() =>
                                            update.mutate(
                                                { id: r.id, done: true },
                                                { onError: (e) => toast.error(errorMessage(e)) },
                                            )
                                        }
                                    >
                                        <Check aria-hidden />
                                    </IconButton>
                                </li>
                            ))}
                        </ul>
                    )}
                </FlatCard>
            </div>
        </section>
    );
}
