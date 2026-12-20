import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Tip } from "@/components/common/tip";
import type { Metric } from "@/lib/api";
import { cn } from "@/lib/utils";

export type MetricFormat = "count" | "percent" | "hours";

export function formatMetric(value: number, format: MetricFormat): string {
    if (format === "percent") return `${value}%`;
    if (format === "hours") {
        if (value < 1) return `${Math.max(1, Math.round(value * 60))} min`;
        if (value < 48) return `${value.toFixed(value < 10 ? 1 : 0)} h`;
        return `${(value / 24).toFixed(1)} days`;
    }
    return value.toLocaleString("en-IN");
}

function Delta({
    metric: { value, previous },
    format,
    lowerIsBetter,
    days,
}: {
    metric: Metric;
    format: MetricFormat;
    lowerIsBetter?: boolean;
    days: number;
}) {
    if (value === null) return <>Not enough data yet</>;
    if (previous === null) return <>Nothing to compare with</>;
    const diff = value - previous;
    if (diff === 0) return <>Same as the {days} days before</>;
    const good = lowerIsBetter ? diff < 0 : diff > 0;
    const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
    return (
        <>
            <Icon className={cn("size-3.5", good ? "text-success" : "text-destructive")} aria-hidden />
            <span className="sr-only">{diff > 0 ? "Up" : "Down"}</span>
            was {formatMetric(previous, format)}
        </>
    );
}

export function StatTile({
    label,
    metric,
    format = "count",
    lowerIsBetter,
    days,
    hint,
}: {
    label: string;
    metric: Metric;
    format?: MetricFormat;
    lowerIsBetter?: boolean;
    days: number;
    hint?: string;
}) {
    return (
        <div className="bg-card px-4 py-3">
            <div className="text-xs text-muted-foreground">
                {hint ? (
                    <Tip label={hint}>
                        <span
                            tabIndex={0}
                            className="cursor-help underline decoration-dotted underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                            {label}
                        </span>
                    </Tip>
                ) : (
                    label
                )}
            </div>
            <div className={cn("text-xl font-semibold", metric.value === null && "text-base text-muted-foreground")}>
                {metric.value === null ? "No data" : formatMetric(metric.value, format)}
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Delta metric={metric} format={format} lowerIsBetter={lowerIsBetter} days={days} />
            </div>
        </div>
    );
}
