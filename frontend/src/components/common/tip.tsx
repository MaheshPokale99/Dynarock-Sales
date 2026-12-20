"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function Tip({
    label,
    side,
    children,
}: {
    label: React.ReactNode;
    side?: "top" | "bottom" | "left" | "right";
    children: React.ReactElement<Record<string, unknown>>;
}) {
    return (
        <Tooltip>
            <TooltipTrigger render={children} />
            <TooltipContent side={side}>{label}</TooltipContent>
        </Tooltip>
    );
}
