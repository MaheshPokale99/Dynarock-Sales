"use client";

import { useQuery } from "@tanstack/react-query";
import { Monitor, Moon, Smartphone, Sun, Type } from "lucide-react";
import { useRef, useState } from "react";
import { FlatCard } from "@/components/common/flat-card";
import { ErrorState } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePreferences } from "@/hooks/use-preferences";
import { api, errorMessage, type SendInput } from "@/lib/api";
import { cn } from "@/lib/utils";

type View = "desktop" | "mobile" | "text";

export const previewDocument = (html: string, dark: boolean) =>
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'"><base target="_blank"></head><body style="margin:0;padding:${html.includes("data-layout") ? 0 : "16px"};background:${dark ? "#0a0a0a" : "#ffffff"};${dark && !html.includes("data-layout") ? "filter:invert(0.9) hue-rotate(180deg);background:#ffffff;" : ""}">${html.replaceAll(
        "@media (prefers-color-scheme:dark)",
        dark ? "@media all" : "@media not all",
    )}</body></html>`;

export function EmailFrame({
    html,
    device,
    dark = false,
    fit = false,
    className,
}: {
    html: string;
    device: "desktop" | "mobile";
    dark?: boolean;
    fit?: boolean;
    className?: string;
}) {
    const ref = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState(384);
    const measure = () => {
        const body = ref.current?.contentDocument?.body;
        if (fit && body) setHeight(Math.ceil(body.getBoundingClientRect().height));
    };
    return (
        <div className={cn("flex min-h-0 justify-center overflow-hidden bg-muted", className)}>
            <iframe
                ref={ref}
                title="Email preview"
                sandbox={`allow-popups allow-popups-to-escape-sandbox${fit ? " allow-same-origin" : ""}`}
                onLoad={measure}
                style={fit ? { height } : undefined}
                srcDoc={previewDocument(html, dark)}
                className={cn(
                    "h-full border-0 bg-white",
                    device === "mobile" ? "w-[375px] max-w-full border-x" : "w-full",
                )}
            />
        </div>
    );
}

export function EmailPreviewDialog({ input, onClose }: { input: SendInput | null; onClose: () => void }) {
    return (
        <Dialog open={input !== null} onOpenChange={(next) => !next && onClose()}>
            <DialogContent className="flex h-[92svh] max-h-[900px] flex-col gap-3 sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>Preview</DialogTitle>
                    <DialogDescription>This is exactly what they receive.</DialogDescription>
                </DialogHeader>
                {input && <PreviewBody input={input} />}
            </DialogContent>
        </Dialog>
    );
}

function PreviewBody({ input }: { input: SendInput }) {
    const { previewDevice } = usePreferences();
    const [view, setView] = useState<View>(previewDevice);
    const [dark, setDark] = useState(false);
    const [openedAt] = useState(() => Date.now());
    const preview = useQuery({
        queryKey: ["email-preview", openedAt],
        queryFn: () => api.emails.preview(input),
        gcTime: 0,
        staleTime: Infinity,
    });
    const people = [...input.to, ...input.cc];

    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <ToggleGroup
                    value={[view]}
                    onValueChange={(v) => v[0] && setView(v[0] as View)}
                    variant="outline"
                    size="sm"
                    aria-label="Preview as"
                >
                    <ToggleGroupItem value="desktop">
                        <Monitor aria-hidden />
                        Desktop
                    </ToggleGroupItem>
                    <ToggleGroupItem value="mobile">
                        <Smartphone aria-hidden />
                        Mobile
                    </ToggleGroupItem>
                    <ToggleGroupItem value="text">
                        <Type aria-hidden />
                        Plain text
                    </ToggleGroupItem>
                </ToggleGroup>
                <Toggle
                    size="sm"
                    variant="outline"
                    pressed={dark}
                    onPressedChange={setDark}
                    disabled={view === "text"}
                    aria-label="Show in a dark mail app"
                >
                    {dark ? <Moon aria-hidden /> : <Sun aria-hidden />}
                    {dark ? "Dark mail app" : "Light mail app"}
                </Toggle>
                {preview.data && (
                    <Badge variant="outline" className="ml-auto">
                        {preview.data.format === "branded" ? "Branded layout" : "Simple layout"}
                    </Badge>
                )}
            </div>
            {preview.isError ? (
                <ErrorState message={errorMessage(preview.error)} onRetry={() => void preview.refetch()} />
            ) : preview.isPending ? (
                <Skeleton className="min-h-0 flex-1 rounded-lg" />
            ) : (
                <FlatCard className="min-h-0 flex-1 bg-transparent">
                    <dl className="space-y-0.5 border-b bg-card px-4 py-2.5 text-sm">
                        <dt className="sr-only">Subject</dt>
                        <dd className="truncate text-base font-semibold">{preview.data.subject || "(no subject)"}</dd>
                        <dt className="sr-only">From</dt>
                        <dd className="truncate">
                            {preview.data.from.name}{" "}
                            <span className="text-muted-foreground">&lt;{preview.data.from.email}&gt;</span>
                        </dd>
                        <dt className="sr-only">To</dt>
                        <dd className="truncate text-xs text-muted-foreground">
                            to {people.length ? people.join(", ") : "(no recipients yet)"}
                        </dd>
                    </dl>
                    {view === "text" ? (
                        <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-xs whitespace-pre-wrap">
                            {preview.data.text}
                        </pre>
                    ) : (
                        <EmailFrame html={preview.data.html} device={view} dark={dark} className="flex-1" />
                    )}
                </FlatCard>
            )}
        </>
    );
}
