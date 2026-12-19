"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import {
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Dashboard } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Panel } from "./dashboard-page";

const config = {
    sent: { label: "Emails sent", color: "var(--chart-1)" },
    replies: { label: "Client replies", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ActivityChart({ data }: { data: Dashboard }) {
    const [asTable, setAsTable] = useState(false);
    const weekly = data.range.interval === "week";
    const rows = data.series.map((b) => ({ ...b, label: formatDate(b.date, "short") }));
    const empty = rows.every((r) => r.sent === 0 && r.replies === 0);

    return (
        <Panel
            title="Emails and replies"
            description={`Per ${data.range.interval}, India time. Sent includes automatic follow-ups.`}
            action={
                !empty && (
                    <Button variant="ghost" size="sm" onClick={() => setAsTable((v) => !v)}>
                        {asTable ? "Show chart" : "Show table"}
                    </Button>
                )
            }
        >
            {empty ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                    No email was sent or received in this period.
                </p>
            ) : asTable ? (
                <div className="max-h-72 overflow-y-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{weekly ? "Week of" : "Day"}</TableHead>
                                <TableHead className="text-right">Sent</TableHead>
                                <TableHead className="text-right">Of those, follow-ups</TableHead>
                                <TableHead className="text-right">Replies</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.date}>
                                    <TableCell>{r.label}</TableCell>
                                    <TableCell className="text-right tabular-nums">{r.sent}</TableCell>
                                    <TableCell className="text-right tabular-nums">{r.followUps}</TableCell>
                                    <TableCell className="text-right tabular-nums">{r.replies}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <ChartContainer config={config} className="aspect-auto h-56 w-full">
                    <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={{ stroke: "var(--border)" }}
                            tickMargin={8}
                            minTickGap={24}
                        />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                        <ChartTooltip
                            cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                            content={<ChartTooltipContent />}
                        />
                        <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
                        {(Object.keys(config) as (keyof typeof config)[]).map((key) => (
                            <Line
                                key={key}
                                dataKey={key}
                                type="linear"
                                stroke={`var(--color-${key})`}
                                strokeWidth={2}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                dot={false}
                                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                                isAnimationActive={false}
                            />
                        ))}
                    </LineChart>
                </ChartContainer>
            )}
        </Panel>
    );
}
