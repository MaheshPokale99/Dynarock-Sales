"use client";

import { Bell, CalendarClock, Check, Reply, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/common/icon-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToday } from "@/hooks/use-analytics";
import { useReminders, useUpdateReminder } from "@/hooks/use-reminders";
import { errorMessage } from "@/lib/api";
import { formatWhen } from "@/lib/format";
import { cn } from "@/lib/utils";

function Row({
    icon: Icon,
    count,
    label,
    href,
    onGo,
}: {
    icon: LucideIcon;
    count: number;
    label: string;
    href: string;
    onGo: () => void;
}) {
    if (count === 0) return null;
    return (
        <Link
            href={href}
            onClick={onGo}
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
        >
            <Icon className="size-4 text-muted-foreground" aria-hidden />
            <span className="flex-1">{label}</span>
            <span className="font-semibold tabular-nums">{count}</span>
        </Link>
    );
}

export function AttentionMenu() {
    const [open, setOpen] = useState(false);
    const { data: today } = useToday();
    const { data: reminders } = useReminders({ scope: "mine", done: "false" });
    const update = useUpdateReminder();
    const [soon] = useState(() => Date.now() + 86_400_000);

    const due = (reminders ?? []).filter((r) => Date.parse(r.dueAt) < soon).slice(0, 6);
    const problems = (today?.followUps.held ?? 0) + (today?.followUps.failed ?? 0);
    const overdue = today?.reminders.overdue ?? 0;
    const urgent = problems + overdue + (today?.approvals ?? 0);
    const empty = today && !today.needsReply && !today.approvals && !problems && due.length === 0;
    const close = () => setOpen(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={<Button variant="ghost" size="icon-sm" className="relative" />}
                aria-label={urgent ? `Needs attention: ${urgent}` : "Needs attention"}
            >
                <Bell aria-hidden />
                {urgent > 0 && (
                    <Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                        {urgent > 99 ? "99+" : urgent}
                    </Badge>
                )}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 gap-0 p-2">
                <p className="px-2 pt-1 pb-2 text-sm font-semibold">Needs attention</p>
                <Row
                    icon={Reply}
                    count={today?.needsReply ?? 0}
                    label="Clients waiting for a reply"
                    href="/inbox?f=needs_reply"
                    onGo={close}
                />
                <Row
                    icon={Sparkles}
                    count={today?.approvals ?? 0}
                    label="AI replies to review"
                    href="/approvals"
                    onGo={close}
                />
                <Row
                    icon={TriangleAlert}
                    count={problems}
                    label="Scheduled emails held or failed"
                    href="/follow-ups?tab=attention"
                    onGo={close}
                />
                {due.length > 0 && (
                    <div className="mt-1 border-t pt-2">
                        <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">Your reminders</p>
                        <ul>
                            {due.map((r) => (
                                <li key={r.id} className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
                                    <CalendarClock
                                        className={cn(
                                            "size-4 shrink-0 text-muted-foreground",
                                            r.overdue && "text-destructive",
                                        )}
                                        aria-hidden
                                    />
                                    <Link
                                        href={
                                            r.contact
                                                ? `/contacts/${r.contact.id}`
                                                : r.threadId
                                                  ? `/inbox?f=all&t=${r.threadId}`
                                                  : "/dashboard"
                                        }
                                        onClick={close}
                                        className="min-w-0 flex-1"
                                    >
                                        <span className="block truncate text-sm">{r.title}</span>
                                        <span
                                            className={cn(
                                                "block truncate text-xs text-muted-foreground",
                                                r.overdue && "text-destructive",
                                            )}
                                        >
                                            {formatWhen(r.dueAt)}
                                            {r.contact ? ` · ${r.contact.name}` : ""}
                                        </span>
                                    </Link>
                                    <IconButton
                                        label="Mark as done"
                                        onClick={() =>
                                            update.mutate(
                                                { id: r.id, done: true },
                                                {
                                                    onSuccess: () => toast.success("Reminder done"),
                                                    onError: (e) => toast.error(errorMessage(e)),
                                                },
                                            )
                                        }
                                    >
                                        <Check aria-hidden />
                                    </IconButton>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                {empty && <p className="px-2 pb-2 text-sm text-muted-foreground">Nothing is waiting for you.</p>}
            </PopoverContent>
        </Popover>
    );
}
