"use client";

import { CalendarClock, CheckCircle2, PauseCircle } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, PageHeader } from "@/components/common/page-header";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMe } from "@/hooks/use-auth";
import { useScheduled, useScheduledCounts } from "@/hooks/use-automation";
import { useUrlParams } from "@/hooks/use-url-params";
import { errorMessage, type ScheduledEmail, type ScheduledStatus } from "@/lib/api";
import { dayKey, formatDate, formatWeekday } from "@/lib/format";
import { Plans } from "./plans";
import { ScheduledItem } from "./scheduled-item";

function dayGroup(iso: string) {
    const now = new Date();
    const key = dayKey(iso);
    if (key <= dayKey(now)) return "Today";
    if (key === dayKey(new Date(now.getTime() + 86_400_000))) return "Tomorrow";
    return `${formatWeekday(iso, "long")}, ${formatDate(iso, "short")}`;
}

interface ListProps {
    status: ScheduledStatus;
    kind?: "follow_up" | "send_later";
    emptyTitle: string;
    emptyText?: string;
}

function List({ status, kind, emptyTitle, emptyText }: ListProps) {
    const list = useScheduled({ status, kind });
    if (list.isError) return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />;
    if (list.isPending) return <Skeleton className="h-48 rounded-lg" />;
    if (list.data.length === 0) return <EmptyState icon={CalendarClock} title={emptyTitle} description={emptyText} />;
    if (status !== "scheduled") return <Items items={list.data} />;

    const groups = new Map<string, ScheduledEmail[]>();
    for (const s of list.data) {
        const day = dayGroup(s.sendAt);
        groups.set(day, [...(groups.get(day) ?? []), s]);
    }
    return (
        <div className="space-y-5">
            {[...groups].map(([day, items]) => (
                <section key={day}>
                    <h2 className="mb-1.5 text-sm font-medium text-muted-foreground">
                        {day} ({items.length})
                    </h2>
                    <Items items={items} />
                </section>
            ))}
        </div>
    );
}

const Items = ({ items }: { items: ScheduledEmail[] }) => (
    <div className="space-y-2">
        {items.map((s) => (
            <ScheduledItem key={s.id} item={s} />
        ))}
    </div>
);

function Attention() {
    const scheduled = useScheduled({ status: "scheduled" });
    const failed = useScheduled({ status: "failed" });
    const error = scheduled.error ?? failed.error;
    if (error)
        return (
            <ErrorState
                message={errorMessage(error)}
                onRetry={() => {
                    void scheduled.refetch();
                    void failed.refetch();
                }}
            />
        );
    if (!scheduled.data || !failed.data) return <Skeleton className="h-48 rounded-lg" />;
    const items = [...scheduled.data.filter((s) => s.heldReason), ...failed.data];
    if (items.length === 0)
        return (
            <EmptyState
                icon={CheckCircle2}
                title="Nothing needs you"
                description="Emails that were held back or couldn’t be sent show up here."
            />
        );
    return <Items items={items} />;
}

export function FollowUpsPage() {
    const { data: me } = useMe();
    const { data: counts } = useScheduledCounts();
    const { get, set } = useUrlParams();
    const attention = (counts?.held ?? 0) + (counts?.failed ?? 0);

    return (
        <>
            <PageHeader
                title="Follow-ups"
                description={
                    counts
                        ? `${counts.upcoming} scheduled, ${counts.today} due today. ${counts.sentToday} of ${counts.dailyCap} automatic emails sent today.`
                        : "Emails that send by themselves."
                }
            />
            {counts?.paused && (
                <Alert className="mb-4 border-warning/50">
                    <PauseCircle className="text-warning" aria-hidden />
                    <AlertTitle>Automatic follow-ups are paused</AlertTitle>
                    <AlertDescription>
                        Plans carry on from where they were once they’re turned back on.
                    </AlertDescription>
                    {me?.role === "admin" && (
                        <AlertAction>
                            <Button
                                size="sm"
                                variant="outline"
                                nativeButton={false}
                                render={<Link href="/settings?s=automation" />}
                            >
                                Automation settings
                            </Button>
                        </AlertAction>
                    )}
                </Alert>
            )}
            <Tabs
                value={get("tab") || "scheduled"}
                onValueChange={(v) => set({ tab: v === "scheduled" ? null : (v as string) })}
            >
                <TabsList className="max-w-full justify-start overflow-x-auto">
                    <TabsTrigger value="scheduled">Follow-ups</TabsTrigger>
                    <TabsTrigger value="later">Send later</TabsTrigger>
                    <TabsTrigger value="attention">Needs attention{attention > 0 ? ` (${attention})` : ""}</TabsTrigger>
                    <TabsTrigger value="sent">Sent</TabsTrigger>
                    <TabsTrigger value="cancelled">Stopped</TabsTrigger>
                    <TabsTrigger value="plans">Plans</TabsTrigger>
                </TabsList>
                <TabsContent value="scheduled" className="pt-2">
                    <List
                        status="scheduled"
                        kind="follow_up"
                        emptyTitle="No follow-ups scheduled"
                        emptyText="Choose a plan while writing an email, or start one from a conversation that’s waiting for a reply. They stop as soon as the client answers."
                    />
                </TabsContent>
                <TabsContent value="later" className="pt-2">
                    <List
                        status="scheduled"
                        kind="send_later"
                        emptyTitle="Nothing waiting to send"
                        emptyText="Use the arrow next to Send to pick a time."
                    />
                </TabsContent>
                <TabsContent value="attention" className="pt-2">
                    <Attention />
                </TabsContent>
                <TabsContent value="sent" className="pt-2">
                    <List status="sent" emptyTitle="Nothing sent yet" />
                </TabsContent>
                <TabsContent value="cancelled" className="pt-2">
                    <List status="cancelled" emptyTitle="Nothing stopped" />
                </TabsContent>
                <TabsContent value="plans" className="pt-2">
                    <Plans />
                </TabsContent>
            </Tabs>
        </>
    );
}
