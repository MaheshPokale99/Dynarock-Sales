"use client";

import DOMPurify from "dompurify";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

export function SafeHtml({ html, className }: { html: string; className?: string }) {
    const clean = useMemo(
        () => DOMPurify.sanitize(html, { FORBID_TAGS: ["style", "form", "input", "button", "img"] }),
        [html],
    );
    return (
        <div
            className={cn("email-editor px-3 py-2.5 [overflow-wrap:anywhere]", className)}
            dangerouslySetInnerHTML={{ __html: clean }}
        />
    );
}
