"use client";

import { PenSquare } from "lucide-react";
import { ErrorState, PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDashboard } from "@/hooks/use-analytics";
import { useUrlParams } from "@/hooks/use-url-params";
import { errorMessage, type Dashboard } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { INTENT_LABELS, STAGE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useCompose } from "../compose/compose-provider";
import { ActivityChart } from "./activity-chart";
import { BarList } from "./bar-list";
import { SegmentedBar } from "./segmented-bar";
import { StatTile } from "./stat-tile";
import { TodayPanel } from "./today";

type Days = 7 | 30 | 90;

function Tiles({ data }: { data: Dashboard }) {
    const { kpis, range } = data;
    const days = range.days;
    return (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4">
            <StatTile label="Emails sent" metric={kpis.emailsSent} days={days} hint="Including automatic follow-ups" />
            <StatTile label="Client replies" metric={kpis.replies} days={days} hint="Auto-replies don’t count" />
            <StatTile
                label="Reply rate"
                metric={kpis.replyRate}
                format="percent"
                days={days}
                hint="Conversations started in this period that got a reply"
            />
            <StatTile label="Demos booked" metric={kpis.demosBooked} days={days} hint="Moved to Demo scheduled" />
            <StatTile label="Won" metric={kpis.won} days={days} hint="Moved to Won" />
            <StatTile label="New contacts" metric={kpis.newContacts} days={days} />
            <StatTile
                label="Clients reply after"
                metric={kpis.avgClientReplyHours}
                format="hours"
                lowerIsBetter
                days={days}
                hint="Average from our first email to their first reply"
            />
            <StatTile
                label="We reply after"
                metric={kpis.avgResponseHours}
                format="hours"
                lowerIsBetter
                days={days}
                hint="Average from a client’s email to our answer"
            />
        </div>
    );
}

export function Panel({
    title,
    description,
    action,
    children,
}: {
    title: string;
    description?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="min-w-0 rounded-lg border bg-card">
            <header className="flex items-start justify-between gap-3 px-4 pt-3">
                <div>
                    <h2 className="text-sm font-semibold">{title}</h2>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
                {action}
            </header>
            <div className="p-4 pt-3">{children}</div>
        </section>
    );
}

function Panels({ data }: { data: Dashboard }) {
    const total = data.pipeline.reduce((s, p) => s + p.count, 0);
    const s = data.ai.suggestions;
    const open = data.pipeline.filter((p) => p.stage !== "lost");
    const beyond = (i: number) => open.slice(i).reduce((sum, p) => sum + p.count, 0);

    return (
        <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="Pipeline now" description={`Where all ${total.toLocaleString("en-IN")} contacts are today`}>
                <BarList
                    rows={data.pipeline.map((p) => {
                        const i = open.findIndex((x) => x.stage === p.stage);
                        return {
                            key: p.stage,
                            label: STAGE_LABELS[p.stage],
                            value: p.count,
                            href: `/contacts?stage=${p.stage}`,
                            detail: i >= 0 ? `${beyond(i)} are here or further along` : undefined,
                        };
                    })}
                    emptyText="No contacts yet."
                />
            </Panel>
            <Panel
                title="Replies by follow-up"
                description="Share of automatic follow-ups answered before the next one"
            >
                <BarList
                    max={100}
                    rows={data.followUpSteps.map((f) => ({
                        key: String(f.step),
                        label: `Follow-up ${f.step}`,
                        value: f.replyRate ?? 0,
                        display: f.replyRate === null ? "Too early" : `${f.replyRate}%`,
                        detail: `${f.replied} of ${f.sent} answered`,
                    }))}
                    emptyText="No automatic follow-ups were sent in this period."
                    showZero
                />
            </Panel>
            <Panel title="What clients say" description="How AI labelled the replies in this period">
                <BarList
                    rows={data.intents.map((i) => ({
                        key: i.intent,
                        label: INTENT_LABELS[i.intent],
                        value: i.count,
                        href: `/inbox?f=all&intent=${i.intent}`,
                    }))}
                    emptyText="No labelled replies in this period."
                />
            </Panel>
            <Panel
                title="AI reply drafts"
                description={`What the team did with them${s.pending ? `. ${s.pending} still waiting` : ""}`}
            >
                <SegmentedBar
                    label="AI reply drafts"
                    segments={[
                        { key: "asis", label: "Sent as written", value: s.sentAsIs, color: "var(--chart-1)" },
                        { key: "edited", label: "Sent after editing", value: s.sentEdited, color: "var(--chart-2)" },
                        { key: "rejected", label: "Rejected", value: s.rejected, color: "var(--chart-3)" },
                    ]}
                />
                <p className="mt-3 text-xs text-muted-foreground">
                    {data.ai.calls.toLocaleString("en-IN")} AI requests
                    {data.ai.failedCalls ? `, ${data.ai.failedCalls} failed` : ""}
                </p>
            </Panel>
        </div>
    );
}

const RIGHT = "text-right tabular-nums";

function TeamTable({ data }: { data: Dashboard }) {
    return (
        <section className="overflow-hidden rounded-lg border bg-card">
            <h2 className="border-b px-4 py-2.5 text-sm font-semibold">Team in this period</h2>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="pl-4">Salesperson</TableHead>
                        <TableHead className="text-right">Emails</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">Follow-ups</TableHead>
                        <TableHead className="hidden text-right lg:table-cell">Conversations started</TableHead>
                        <TableHead className="text-right">Reply rate</TableHead>
                        <TableHead className="hidden text-right sm:table-cell">Demos</TableHead>
                        <TableHead className="text-right">Won</TableHead>
                        <TableHead className="hidden pr-4 text-right lg:table-cell">AI replies approved</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {data.team.map((t) => (
                        <TableRow key={t.userId}>
                            <TableCell className="pl-4 font-medium">
                                {t.name}
                                {t.disabled && <span className="font-normal text-muted-foreground"> (disabled)</span>}
                            </TableCell>
                            <TableCell className={RIGHT}>{t.emailsSent}</TableCell>
                            <TableCell className={cn(RIGHT, "hidden sm:table-cell")}>{t.followUpsSent}</TableCell>
                            <TableCell className={cn(RIGHT, "hidden lg:table-cell")}>
                                {t.conversationsStarted}
                            </TableCell>
                            <TableCell className={RIGHT}>
                                {t.replyRate === null ? "No data" : `${t.replyRate}%`}
                            </TableCell>
                            <TableCell className={cn(RIGHT, "hidden sm:table-cell")}>{t.demosBooked}</TableCell>
                            <TableCell className={RIGHT}>{t.won}</TableCell>
                            <TableCell className={cn(RIGHT, "hidden pr-4 lg:table-cell")}>
                                {t.aiRepliesApproved}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </section>
    );
}

export function DashboardPage() {
    const { get, set } = useUrlParams();
    const days: Days = get("days") === "7" ? 7 : get("days") === "90" ? 90 : 30;
    const dashboard = useDashboard(days);
    const compose = useCompose();
    const data = dashboard.data;

    return (
        <div className="space-y-5">
            <div>
                <PageHeader
                    title="Dashboard"
                    actions={
                        <Button variant="outline" onClick={() => compose.open()}>
                            <PenSquare data-icon="inline-start" />
                            Compose
                        </Button>
                    }
                />
                <TodayPanel />
            </div>
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="font-heading text-lg font-semibold">Results</h2>
                        {data && (
                            <p className="text-xs text-muted-foreground">
                                {formatDate(data.range.from)} to {formatDate(data.range.to)}, compared with the {days}{" "}
                                days before
                            </p>
                        )}
                    </div>
                    <ToggleGroup
                        value={[String(days)]}
                        onValueChange={(v) => v[0] && set({ days: v[0] === "30" ? null : (v[0] as string) })}
                        variant="outline"
                        size="sm"
                        aria-label="Period"
                    >
                        <ToggleGroupItem value="7">7 days</ToggleGroupItem>
                        <ToggleGroupItem value="30">30 days</ToggleGroupItem>
                        <ToggleGroupItem value="90">90 days</ToggleGroupItem>
                    </ToggleGroup>
                </div>
                {dashboard.isError && !data ? (
                    <ErrorState message={errorMessage(dashboard.error)} onRetry={() => void dashboard.refetch()} />
                ) : !data ? (
                    <div className="space-y-3" role="status" aria-label="Loading results">
                        <Skeleton className="h-44 rounded-lg" />
                        <Skeleton className="h-72 rounded-lg" />
                    </div>
                ) : (
                    <div className={cn("space-y-3 transition-opacity", dashboard.isPlaceholderData && "opacity-60")}>
                        <Tiles data={data} />
                        <ActivityChart data={data} />
                        <Panels data={data} />
                        <TeamTable data={data} />
                    </div>
                )}
            </div>
        </div>
    );
}
