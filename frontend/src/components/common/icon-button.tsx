"use client";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function IconButton({
    label,
    shortcut,
    children,
    size = "icon-sm",
    variant = "ghost",
    side,
    ...props
}: React.ComponentProps<typeof Button> & {
    label: string;
    shortcut?: string;
    side?: "top" | "bottom" | "left" | "right";
}) {
    return (
        <Tooltip>
            <TooltipTrigger
                render={<Button type="button" variant={variant} size={size} aria-label={label} {...props} />}
            >
                {children}
            </TooltipTrigger>
            <TooltipContent side={side}>
                {label}
                {shortcut && <Kbd>{shortcut}</Kbd>}
            </TooltipContent>
        </Tooltip>
    );
}
