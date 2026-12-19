import Link from "next/link";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface BarRow {
    key: string;
    label: string;
    value: number;
    display?: string;
    detail?: string;
    href?: string;
}

export function BarList({
    rows,
    max,
    emptyText,
    showZero,
}: {
    rows: BarRow[];
    max?: number;
    emptyText: string;
    showZero?: boolean;
}) {
    if (rows.length === 0 || (!showZero && rows.every((r) => r.value === 0)))
        return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
    const top = max ?? Math.max(...rows.map((r) => r.value), 1);

    return (
        <ul className="space-y-1">
            {rows.map((r) => {
                const text = r.display ?? r.value.toLocaleString("en-IN");
                return (
                    <li key={r.key} className="grid grid-cols-[minmax(6rem,8.5rem)_1fr] items-center gap-3 text-sm">
                        {r.href ? (
                            <Link href={r.href} className="truncate hover:underline" title={r.label}>
                                {r.label}
                            </Link>
                        ) : (
                            <span className="truncate" title={r.label}>
                                {r.label}
                            </span>
                        )}
                        <Tooltip>
                            <TooltipTrigger
                                render={
                                    <div
                                        className="flex h-6 min-w-0 cursor-default items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        tabIndex={0}
                                        aria-label={`${r.label}: ${text}${r.detail ? `, ${r.detail}` : ""}`}
                                    />
                                }
                            >
                                {r.value > 0 && (
                                    <span
                                        className="block h-3 shrink-0 rounded-r-[4px] bg-chart-1"
                                        style={{ width: `calc((100% - 4rem) * ${r.value / top})`, minWidth: "4px" }}
                                    />
                                )}
                                <span className="shrink-0 text-xs font-medium tabular-nums">{text}</span>
                            </TooltipTrigger>
                            <TooltipContent>
                                {r.label}: {text}
                                {r.detail ? `. ${r.detail}` : ""}
                            </TooltipContent>
                        </Tooltip>
                    </li>
                );
            })}
        </ul>
    );
}
