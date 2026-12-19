import { Mail } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import type { Thread } from "@/lib/api";
import { THREAD_STATE_LABELS } from "@/lib/labels";
import { displayName, listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";

export function ConversationList({ threads, emptyText }: { threads: Thread[]; emptyText: string }) {
    if (threads.length === 0) return <EmptyState icon={Mail} title="No conversations yet" description={emptyText} />;
    return (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {threads.map((t) => (
                <li key={t.id}>
                    <Link
                        href={`/inbox?f=all&t=${t.id}`}
                        className="flex items-center gap-3 px-4 py-[var(--row-py)] hover:bg-muted/60"
                    >
                        <div className="min-w-0 flex-1">
                            <div className={cn("truncate text-sm", t.unread ? "font-semibold" : "font-medium")}>
                                {t.subject || "(no subject)"}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                                {t.participants.map(displayName).join(", ")} · {t.snippet}
                            </p>
                        </div>
                        <Badge variant={t.state === "needs_reply" ? "default" : "outline"} className="max-sm:hidden">
                            {THREAD_STATE_LABELS[t.state]}
                        </Badge>
                        <time className="w-16 shrink-0 text-right text-xs text-muted-foreground">
                            {listTime(t.lastMessageAt)}
                        </time>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
