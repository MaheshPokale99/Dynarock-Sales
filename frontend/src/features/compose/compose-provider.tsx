"use client";

import { Maximize2, Minimize2, Minus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-auth";
import { useRefreshMail } from "@/hooks/use-mail";
import { api, errorMessage } from "@/lib/api";
import { useDevice } from "@/lib/device-store";
import { cn } from "@/lib/utils";
import { ComposeForm } from "./compose-form";
import { initFromBody, type ComposeInit } from "./compose-types";
import { recoverDrafts } from "./draft-saver";

interface ComposeWindow {
    key: number;
    init: ComposeInit;
    title: string;
    minimized: boolean;
    maximized: boolean;
}

interface HeldEmail {
    scheduledId: string;
    sendAt: string;
    recipients: string[];
    followUps: boolean;
    isNew: boolean;
    restore: ComposeInit;
}

interface ComposeApi {
    open: (init?: Partial<ComposeInit>) => void;
    hold: (email: HeldEmail) => void;
}

const ComposeContext = createContext<ComposeApi | null>(null);
const MAX_WINDOWS = 3;
const DEFAULT_SIZE = { width: 620, height: 640 };
const MIN_SIZE = { width: 440, height: 380 };
let nextKey = 1;

export function useCompose() {
    const ctx = useContext(ComposeContext);
    if (!ctx) throw new Error("useCompose must be used inside ComposeProvider");
    return ctx;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function confirmDelivery(id: string) {
    for (let i = 0; ; i++) {
        try {
            const result = await api.automation.dispatch(id);
            if ((result.status !== "sending" && result.status !== "scheduled") || i >= 8) return result;
        } catch (e) {
            if (i >= 4) throw e;
        }
        await wait(1_500);
    }
}

export function ComposeProvider({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const { data: me } = useMe();
    const refresh = useRefreshMail();
    const [windows, setWindows] = useState<ComposeWindow[]>([]);
    const [size, setSize] = useDevice("dynarock.compose.size", DEFAULT_SIZE);
    const [live, setLive] = useState<typeof DEFAULT_SIZE | null>(null);
    const refreshRef = useRef(refresh);
    useEffect(() => {
        refreshRef.current = refresh;
    });

    const open = useCallback((init: Partial<ComposeInit> = {}) => {
        setWindows((list) => {
            const existing = init.draftId ? list.find((w) => w.init.draftId === init.draftId) : undefined;
            if (existing) return list.map((w) => ({ ...w, minimized: w.key !== existing.key, maximized: false }));
            const win: ComposeWindow = {
                key: nextKey++,
                init: { mode: "new", ...init },
                title: init.subject || "New email",
                minimized: false,
                maximized: false,
            };
            const others = list.map((w) => ({ ...w, minimized: true, maximized: false }));
            return [...others, win].slice(-MAX_WINDOWS);
        });
    }, []);

    const hold = useCallback(
        (email: HeldEmail) => {
            const toastId = `send-${email.scheduledId}`;
            const who =
                email.recipients.length > 1
                    ? `${email.recipients[0]} and ${email.recipients.length - 1} more`
                    : (email.recipients[0] ?? "");
            let undone = false;

            const undo = async () => {
                undone = true;
                try {
                    await api.automation.cancel(email.scheduledId);
                    toast.success("Sending undone", { id: toastId, action: undefined, duration: 3_000 });
                    open(email.restore);
                } catch {
                    toast.error("Too late to undo. The email was already sent.", {
                        id: toastId,
                        action: undefined,
                        duration: 6_000,
                    });
                }
                refreshRef.current();
            };

            const finish = async () => {
                if (undone) return;
                toast.loading("Sending…", { id: toastId, description: who, action: undefined, duration: Infinity });
                try {
                    const result = await confirmDelivery(email.scheduledId);
                    if (result.status === "sent") {
                        toast.success(email.followUps ? "Email sent, follow-ups scheduled" : "Email sent", {
                            id: toastId,
                            description: who,
                            duration: 5_000,
                            action:
                                email.isNew && result.threadId
                                    ? {
                                          label: "View",
                                          onClick: () => router.push(`/inbox?f=all&t=${result.threadId}`),
                                      }
                                    : undefined,
                        });
                    } else if (result.status !== "cancelled") {
                        toast.error("The email wasn’t sent", {
                            id: toastId,
                            description: result.reason || "Open Follow-ups to try again.",
                            duration: Infinity,
                            action: { label: "Open", onClick: () => router.push("/follow-ups?tab=attention") },
                        });
                    }
                } catch (e) {
                    toast.error("Couldn’t confirm the email was sent", {
                        id: toastId,
                        description: `${errorMessage(e)} Check Sent before trying again.`,
                        duration: Infinity,
                        action: { label: "Sent", onClick: () => router.push("/inbox?f=sent") },
                    });
                }
                refreshRef.current();
            };

            const left = Math.max(1_000, Date.parse(email.sendAt) - Date.now());
            toast("Sending…", {
                id: toastId,
                description: who,
                duration: Infinity,
                action: { label: "Undo", onClick: () => void undo() },
            });
            setTimeout(() => void finish(), left);
        },
        [open, router],
    );

    const userId = me?.id;
    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        const check = () =>
            void recoverDrafts(userId).then((list) => {
                if (cancelled || list.length === 0) return;
                refreshRef.current();
                const [first] = list;
                toast.info(
                    list.length === 1
                        ? "An unsaved email was recovered"
                        : `${list.length} unsaved emails were recovered`,
                    {
                        description: list.length === 1 ? first?.body.subject || "(no subject)" : "They’re in Drafts.",
                        duration: 12_000,
                        action: {
                            label: "Open",
                            onClick: () =>
                                list.length === 1 && first
                                    ? open({ ...initFromBody(first.body), draftId: first.draftId })
                                    : router.push("/inbox?f=drafts"),
                        },
                    },
                );
            });
        const timer = setTimeout(check, 2_500);
        window.addEventListener("online", check);
        return () => {
            cancelled = true;
            clearTimeout(timer);
            window.removeEventListener("online", check);
        };
    }, [userId, open, router]);

    const patchWindow = (key: number, patch: Partial<ComposeWindow>) =>
        setWindows((list) => list.map((w) => (w.key === key ? { ...w, ...patch } : w)));
    const toggleMinimized = (key: number) =>
        setWindows((list) =>
            list.map((w) =>
                w.key === key
                    ? { ...w, minimized: !w.minimized, maximized: false }
                    : { ...w, minimized: true, maximized: false },
            ),
        );
    const close = (key: number) => setWindows((list) => list.filter((w) => w.key !== key));

    const startResize = (e: React.PointerEvent) => {
        e.preventDefault();
        const from = { x: e.clientX, y: e.clientY, ...size };
        const at = (ev: PointerEvent) => ({
            width: Math.round(
                Math.min(window.innerWidth - 32, Math.max(MIN_SIZE.width, from.width + from.x - ev.clientX)),
            ),
            height: Math.round(
                Math.min(window.innerHeight - 56, Math.max(MIN_SIZE.height, from.height + from.y - ev.clientY)),
            ),
        });
        const move = (ev: PointerEvent) => setLive(at(ev));
        const up = (ev: PointerEvent) => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            setSize(at(ev));
            setLive(null);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    };

    const value = useMemo(() => ({ open, hold }), [open, hold]);
    const maximized = windows.find((w) => w.maximized);
    const current = live ?? size;

    return (
        <ComposeContext.Provider value={value}>
            {children}
            {live && <div className="fixed inset-0 z-50 cursor-nwse-resize" />}
            {maximized && (
                <div
                    className="fixed inset-0 z-40 bg-black/40"
                    onClick={() => patchWindow(maximized.key, { maximized: false })}
                />
            )}
            <div className="pointer-events-none fixed right-0 bottom-0 z-40 flex max-w-full items-end gap-2 px-4 max-sm:inset-x-0 max-sm:flex-col max-sm:items-stretch max-sm:gap-0 max-sm:px-0">
                {windows.map((w) => (
                    <section
                        key={w.key}
                        aria-label={w.title}
                        style={
                            w.minimized || w.maximized
                                ? undefined
                                : ({ "--w": `${current.width}px`, "--h": `${current.height}px` } as React.CSSProperties)
                        }
                        className={cn(
                            "pointer-events-auto relative flex min-w-0 flex-col overflow-hidden rounded-t-lg border border-b-0 bg-card shadow-2xl",
                            w.minimized
                                ? "w-64 shrink max-sm:w-full max-sm:rounded-none max-sm:border-x-0"
                                : w.maximized
                                  ? "fixed inset-x-4 top-[4svh] bottom-[4svh] mx-auto max-w-5xl rounded-lg border-b max-sm:inset-0 max-sm:rounded-none"
                                  : "h-[min(var(--h),calc(100svh-3.5rem))] w-[min(var(--w),calc(100vw-2rem))] shrink-0 max-sm:fixed max-sm:inset-0 max-sm:h-auto max-sm:w-auto max-sm:rounded-none",
                        )}
                    >
                        {!w.minimized && !w.maximized && (
                            <Tip label="Drag to resize">
                                <div
                                    className="absolute top-0 left-0 z-10 size-3.5 cursor-nwse-resize max-sm:hidden"
                                    onPointerDown={startResize}
                                    aria-hidden
                                />
                            </Tip>
                        )}
                        <header
                            className="flex h-9 shrink-0 cursor-pointer items-center gap-0.5 bg-primary pr-1.5 pl-3 text-primary-foreground dark:bg-secondary dark:text-secondary-foreground"
                            onClick={() => toggleMinimized(w.key)}
                        >
                            <h3 className="min-w-0 flex-1 truncate text-sm font-medium">{w.title}</h3>
                            {[
                                {
                                    label: w.minimized ? "Expand" : "Minimize",
                                    icon: Minus,
                                    run: () => toggleMinimized(w.key),
                                    className: "",
                                },
                                {
                                    label: w.maximized ? "Exit full screen" : "Full screen",
                                    icon: w.maximized ? Minimize2 : Maximize2,
                                    run: () => patchWindow(w.key, { maximized: !w.maximized, minimized: false }),
                                    className: "max-sm:hidden",
                                },
                                {
                                    label: "Save and close",
                                    icon: X,
                                    run: () => close(w.key),
                                    className: "",
                                },
                            ].map(({ label, icon: Icon, run, className }) => (
                                <Tip key={label} label={label}>
                                    <Button
                                        variant="ghost"
                                        size="icon-xs"
                                        className={cn(
                                            "hover:bg-current/15 hover:text-current dark:hover:bg-current/15",
                                            className,
                                        )}
                                        aria-label={label}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            run();
                                        }}
                                    >
                                        <Icon aria-hidden />
                                    </Button>
                                </Tip>
                            ))}
                        </header>
                        <div className={cn("flex min-h-0 flex-1 flex-col", w.minimized && "hidden")}>
                            <ComposeForm
                                init={w.init}
                                variant="window"
                                onDone={() => close(w.key)}
                                onSubjectChange={(s) => {
                                    const title = s.trim() || "New email";
                                    if (title !== w.title) patchWindow(w.key, { title });
                                }}
                            />
                        </div>
                    </section>
                ))}
            </div>
        </ComposeContext.Provider>
    );
}
