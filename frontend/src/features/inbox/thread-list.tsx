"use client";

import { Archive, ArchiveRestore, Clock3, MailOpen, MailQuestion, Paperclip, Pin, Reply, Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/common/icon-button";
import { IntentBadge } from "@/components/common/intent-badge";
import { EmptyState, ErrorState } from "@/components/common/page-header";
import { Tip } from "@/components/common/tip";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useThreads, useUpdateThread } from "@/hooks/use-mail";
import { errorMessage, type Thread, type ThreadPatch } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { displayName, listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import type { FolderInfo } from "./folders";

interface RowProps {
    thread: Thread;
    href: string;
    active: boolean;
    wide: boolean;
    selected: boolean;
    selecting: boolean;
    teamNames: Map<string, string>;
    onToggle: (range: boolean) => void;
    onUpdate: (patch: ThreadPatch, done?: string, undo?: ThreadPatch) => void;
}

function ThreadRow({ thread: t, href, active, wide, selected, selecting, teamNames, onToggle, onUpdate }: RowProps) {
    const who = t.participants[0];
    const title = who ? displayName(who) : "(no recipient)";
    const more = t.participants.length > 1 ? ` +${t.participants.length - 1}` : "";
    const senders = t.senderIds.map((id) => teamNames.get(id)).filter(Boolean);
    const showIntent = t.latestIntent && t.state === "needs_reply";
    const closed = t.state === "closed";

    const people = (
        <>
            {t.lastMessageDirection === "outbound" && (
                <Reply className="mr-1 inline size-3 text-muted-foreground" aria-label="You replied last" />
            )}
            {title}
            <span className="font-normal text-muted-foreground">{more}</span>
            {t.messageCount > 1 && (
                <span className="ml-1 text-xs font-normal text-muted-foreground">({t.messageCount})</span>
            )}
        </>
    );
    const flags = (
        <>
            {t.pinned && <Pin className="size-3.5 fill-current text-info" aria-label="Pinned" />}
            {t.snoozedUntil && (
                <Tip label={`Snoozed until ${whenLabel(t.snoozedUntil)}`}>
                    <span className="flex items-center gap-1 text-xs text-warning">
                        <Clock3 className="size-3.5" aria-hidden />
                        <span className="sr-only">Snoozed until {whenLabel(t.snoozedUntil)}</span>
                    </span>
                </Tip>
            )}
            {t.hasAttachments && <Paperclip className="size-3.5 text-muted-foreground" aria-label="Has attachments" />}
        </>
    );

    return (
        <li
            id={`thread-${t.id}`}
            className={cn(
                "thread-row group relative flex items-start gap-2.5 border-t pr-3 pl-3 transition-colors first:border-t-0 hover:bg-muted/70",
                t.unread ? "bg-card" : "bg-sidebar",
                active && "bg-selected hover:bg-selected",
                selected && "bg-accent hover:bg-accent",
            )}
        >
            {t.unread && <span className="absolute inset-y-0 left-0 w-[3px] bg-brand" aria-hidden />}
            <div
                className={cn(
                    "relative z-10 flex shrink-0 items-center gap-1 pt-[var(--row-py)]",
                    wide && "md:self-center md:pt-0",
                )}
            >
                <div className="relative flex size-7 items-center justify-center">
                    {!wide && (
                        <UserAvatar
                            name={title}
                            className={cn(
                                "size-7 group-focus-within:opacity-0 group-hover:opacity-0",
                                selecting && "opacity-0",
                            )}
                        />
                    )}
                    <Checkbox
                        className={cn(
                            "absolute opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
                            (selecting || wide) && "opacity-100",
                        )}
                        checked={selected}
                        onCheckedChange={(_v, details) => onToggle((details.event as MouseEvent).shiftKey === true)}
                        aria-label={`Select conversation with ${title}`}
                    />
                </div>
                {wide && <StarButton thread={t} onUpdate={onUpdate} />}
            </div>
            <Link
                href={href}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                    "min-w-0 flex-1 py-[var(--row-py)] outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset",
                    wide && "md:flex md:items-center md:gap-3",
                )}
            >
                <div className={cn("flex items-baseline gap-2", wide && "md:w-52 md:shrink-0")}>
                    <span className={cn("min-w-0 truncate text-sm", t.unread && "font-semibold")}>{people}</span>
                    <time
                        className={cn(
                            "ml-auto shrink-0 text-xs text-muted-foreground",
                            t.unread && "font-medium text-brand-strong",
                            wide && "md:hidden",
                        )}
                        dateTime={t.lastMessageAt}
                    >
                        {listTime(t.lastMessageAt)}
                    </time>
                </div>
                <div className={cn("min-w-0", wide && "md:flex md:flex-1 md:items-center md:gap-2")}>
                    <div className={cn("flex items-center gap-1.5", wide && "md:contents")}>
                        <span
                            className={cn(
                                "min-w-0 truncate text-sm",
                                t.unread && "font-semibold",
                                closed && "text-muted-foreground",
                                wide && "md:max-w-[55%] md:shrink-0",
                            )}
                        >
                            {t.subject || "(no subject)"}
                        </span>
                        <span className={cn("ml-auto flex shrink-0 items-center gap-1.5", wide && "md:hidden")}>
                            {flags}
                        </span>
                    </div>
                    <p className={cn("truncate text-xs text-muted-foreground", wide && "md:flex-1")}>{t.snippet}</p>
                    {(senders.length > 0 || showIntent) && (
                        <div className={cn("mt-0.5 flex items-center gap-1.5", wide && "md:mt-0 md:shrink-0")}>
                            {showIntent && (
                                <IntentBadge intent={t.latestIntent!} className="h-4.5 px-1.5 text-[11px]" />
                            )}
                            {senders.length > 0 && (
                                <span
                                    className={cn("truncate text-[11px] text-muted-foreground", wide && "md:max-w-32")}
                                >
                                    {senders.join(", ")}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                {wide && (
                    <span className="hidden shrink-0 items-center gap-1.5 md:flex">
                        {flags}
                        <time
                            className={cn(
                                "w-16 text-right text-xs text-muted-foreground group-focus-within:invisible group-hover:invisible",
                                t.unread && "font-medium text-brand-strong",
                            )}
                            dateTime={t.lastMessageAt}
                        >
                            {listTime(t.lastMessageAt)}
                        </time>
                    </span>
                )}
            </Link>
            <div
                className={cn(
                    "absolute right-2 z-10 flex items-center rounded-md border bg-popover opacity-0 shadow-sm group-focus-within:opacity-100 group-hover:opacity-100 max-md:hidden",
                    wide ? "top-1/2 -translate-y-1/2" : "bottom-1.5",
                )}
            >
                {!wide && <StarButton thread={t} onUpdate={onUpdate} />}
                <IconButton
                    label={t.unread ? "Mark as read" : "Mark as unread"}
                    onClick={() => onUpdate({ unread: !t.unread })}
                >
                    {t.unread ? <MailOpen aria-hidden /> : <MailQuestion aria-hidden />}
                </IconButton>
                <IconButton
                    label={closed ? "Reopen" : "Close"}
                    onClick={() =>
                        onUpdate({ closed: !closed }, closed ? "Conversation reopened" : "Conversation closed", {
                            closed,
                        })
                    }
                >
                    {closed ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                </IconButton>
            </div>
        </li>
    );
}

function StarButton({ thread, onUpdate }: { thread: Thread; onUpdate: RowProps["onUpdate"] }) {
    return (
        <IconButton
            label={thread.starred ? "Remove star" : "Star"}
            aria-pressed={thread.starred}
            onClick={() => onUpdate({ starred: !thread.starred })}
        >
            <Star className={cn(thread.starred && "fill-amber-400 text-amber-500")} aria-hidden />
        </IconButton>
    );
}

export function ThreadList({
    query,
    threads,
    folder,
    filtered,
    onClearFilters,
    activeId,
    hrefFor,
    teamNames,
    wide,
    selected,
    onSelect,
}: {
    query: ReturnType<typeof useThreads>;
    threads: Thread[];
    folder: FolderInfo;
    filtered: boolean;
    onClearFilters: () => void;
    activeId: string | null;
    hrefFor: (id: string) => string;
    teamNames: Map<string, string>;
    wide: boolean;
    selected: Set<string>;
    onSelect: (ids: Set<string>) => void;
}) {
    const update = useUpdateThread();
    const lastPicked = useRef<string | null>(null);
    const sentinel = useRef<HTMLDivElement>(null);
    const { hasNextPage, isFetchingNextPage, fetchNextPage, isFetchNextPageError } = query;

    useEffect(() => {
        const el = sentinel.current;
        if (!el || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return;
        const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && void fetchNextPage(), {
            rootMargin: "400px",
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

    if (query.isError && threads.length === 0)
        return (
            <div className="p-4">
                <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
            </div>
        );
    if (query.isPending) {
        return (
            <div role="status" aria-label="Loading conversations">
                {Array.from({ length: 9 }, (_, i) => (
                    <div key={i} className="flex gap-3 border-b px-3 py-[var(--row-py)]">
                        <Skeleton className="size-7 rounded-full" />
                        <div className="flex-1 space-y-1.5 py-0.5">
                            <Skeleton className="h-3.5 w-1/2" />
                            <Skeleton className="h-3 w-4/5" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }
    if (threads.length === 0) {
        return (
            <EmptyState
                bordered={false}
                icon={folder.icon}
                title={filtered ? "No matches" : folder.empty.title}
                description={filtered ? `Nothing in ${folder.label} matches these filters.` : folder.empty.description}
                action={
                    filtered ? (
                        <Button variant="outline" size="sm" onClick={onClearFilters}>
                            Clear filters
                        </Button>
                    ) : undefined
                }
            />
        );
    }

    const toggle = (id: string, range: boolean) => {
        const next = new Set(selected);
        const from = range && lastPicked.current ? threads.findIndex((t) => t.id === lastPicked.current) : -1;
        const to = threads.findIndex((t) => t.id === id);
        if (from >= 0) for (const t of threads.slice(Math.min(from, to), Math.max(from, to) + 1)) next.add(t.id);
        else if (!next.delete(id)) next.add(id);
        lastPicked.current = id;
        onSelect(next);
    };

    const change = (id: string, patch: ThreadPatch, done?: string, undo?: ThreadPatch) =>
        update.mutate(
            { id, patch },
            {
                onSuccess: () => {
                    if (done)
                        toast.success(done, {
                            action: undo
                                ? { label: "Undo", onClick: () => update.mutate({ id, patch: undo }) }
                                : undefined,
                        });
                },
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    return (
        <>
            <ul aria-label="Conversations">
                {threads.map((t) => (
                    <ThreadRow
                        key={t.id}
                        thread={t}
                        href={hrefFor(t.id)}
                        active={t.id === activeId}
                        wide={wide}
                        selected={selected.has(t.id)}
                        selecting={selected.size > 0}
                        teamNames={teamNames}
                        onToggle={(range) => toggle(t.id, range)}
                        onUpdate={(patch, done, undo) => change(t.id, patch, done, undo)}
                    />
                ))}
            </ul>
            <div ref={sentinel} className="flex justify-center border-t p-3 text-xs text-muted-foreground">
                {isFetchingNextPage ? (
                    <Spinner />
                ) : isFetchNextPageError ? (
                    <Button variant="outline" size="sm" onClick={() => void fetchNextPage()}>
                        Couldn’t load more. Try again
                    </Button>
                ) : hasNextPage ? null : threads.length > 12 ? (
                    "That’s everything"
                ) : null}
            </div>
        </>
    );
}
