"use client";

import { Mailbox, PenSquare } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { useThreads, useUpdateThread } from "@/hooks/use-mail";
import { usePreferences } from "@/hooks/use-preferences";
import { useTeam } from "@/hooks/use-team";
import type { Intent, ThreadFilters } from "@/lib/api";
import { INTENT_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useCompose } from "../compose/compose-provider";
import { DraftsList } from "./drafts-list";
import { folderFor } from "./folders";
import { ListToolbar, type InboxParams } from "./list-toolbar";
import { MailboxBanner } from "./mailbox-banner";
import { ThreadList } from "./thread-list";
import { ThreadView } from "./thread-view";

const dayStart = (day: string) => new Date(`${day}T00:00:00`).toISOString();
const dayEnd = (day: string) => new Date(`${day}T23:59:59.999`).toISOString();
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function readParams(params: URLSearchParams): InboxParams {
    const get = (key: string) => params.get(key) ?? "";
    const day = (key: string) => (isDay(get(key)) ? get(key) : "");
    return {
        q: get("q"),
        by: get("by"),
        from: get("from"),
        after: day("after"),
        until: day("until"),
        attachments: get("att") === "1",
        unread: get("un") === "1",
        intent: get("intent") in INTENT_LABELS ? (get("intent") as Intent) : "",
        sort: get("sort") === "oldest" ? "oldest" : "newest",
    };
}

export function InboxPage() {
    const router = useRouter();
    const pathname = usePathname();
    const search = useSearchParams();
    const { readingPane } = usePreferences();
    const folder = folderFor(search.get("f"));
    const threadId = search.get("t");
    const params = readParams(search);
    const { data: team } = useTeam();
    const teamNames = useMemo(() => new Map((team ?? []).map((m) => [m.id, m.name])), [team]);
    const isDrafts = folder.value === "drafts";

    const filters: ThreadFilters = {
        folder: folder.value === "drafts" ? "all" : folder.value,
        q: params.q || undefined,
        sentBy: params.by || undefined,
        from: params.from || undefined,
        after: params.after ? dayStart(params.after) : undefined,
        until: params.until ? dayEnd(params.until) : undefined,
        attachments: params.attachments ? "true" : undefined,
        unread: params.unread ? "true" : undefined,
        intent: params.intent || undefined,
        sort: params.sort === "oldest" ? "oldest" : undefined,
    };
    const query = useThreads(filters, !isDrafts);
    const threads = useMemo(() => query.data?.pages.flatMap((p) => p.threads) ?? [], [query.data]);

    const scope = JSON.stringify([folder.value, params]);
    const [selection, setSelection] = useState<{ scope: string; ids: Set<string> }>({ scope, ids: new Set() });
    const selected = selection.scope === scope ? selection.ids : new Set<string>();
    const setSelected = (ids: Set<string>) => setSelection({ scope, ids });

    const href = (patch: Record<string, string | null>) => {
        const next = new URLSearchParams(search.toString());
        for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        const query = next.toString();
        return query ? `${pathname}?${query}` : pathname;
    };
    const change = (patch: Record<string, string | null>) =>
        router.replace(href({ ...patch, t: null }), { scroll: false });
    const openThread = (id: string | null) => router.replace(href({ t: id }), { scroll: false });

    const index = threads.findIndex((t) => t.id === threadId);
    const move = (step: 1 | -1) => {
        if (threads.length === 0) return;
        const next = index < 0 ? threads[0] : threads[index + step];
        if (next) openThread(next.id);
        else if (step === 1 && query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    };

    const compose = useCompose();
    const update = useUpdateThread();
    const current = threads[index];
    useHotkeys(
        {
            j: () => move(1),
            k: () => move(-1),
            s: () => current && update.mutate({ id: current.id, patch: { starred: !current.starred } }),
            x: () => {
                if (!current) return;
                const ids = new Set(selected);
                if (!ids.delete(current.id)) ids.add(current.id);
                setSelected(ids);
            },
            Escape: () => (threadId ? openThread(null) : setSelected(new Set())),
            "/": () => document.getElementById("inbox-search")?.focus(),
        },
        !isDrafts,
    );

    useEffect(() => {
        if (!threadId) return;
        document.getElementById(`thread-${threadId}`)?.scrollIntoView({ block: "nearest" });
    }, [threadId]);

    const split = readingPane !== "off" && !isDrafts;
    const sideBySide = split && readingPane === "right";
    const stacked = split && readingPane === "bottom";

    return (
        <div
            className={cn("flex h-(--shell-height) min-h-0 overflow-hidden md:rounded-b-xl", stacked && "lg:flex-col")}
        >
            <section
                aria-label="Conversation list"
                className={cn(
                    "relative flex min-h-0 w-full min-w-0 flex-col bg-card",
                    threadId && (split ? "max-lg:hidden" : "hidden"),
                    sideBySide && "border-r lg:w-[clamp(20rem,30vw,28rem)] lg:shrink-0",
                    stacked && "lg:h-[42%] lg:shrink-0 lg:border-b",
                )}
            >
                <ListToolbar
                    folder={folder}
                    params={params}
                    team={team ?? []}
                    onFolder={(value) => router.push(`${pathname}?f=${value}`)}
                    onChange={change}
                    threads={threads}
                    selected={selected}
                    onSelect={setSelected}
                />
                <MailboxBanner />
                <div className="min-h-0 flex-1 overflow-y-auto max-md:pb-20">
                    {isDrafts ? (
                        <DraftsList />
                    ) : (
                        <ThreadList
                            query={query}
                            threads={threads}
                            folder={folder}
                            filtered={scope !== JSON.stringify([folder.value, readParams(new URLSearchParams())])}
                            onClearFilters={() => router.replace(`${pathname}?f=${folder.value}`)}
                            activeId={threadId}
                            hrefFor={(id) => href({ t: id })}
                            teamNames={teamNames}
                            wide={!sideBySide}
                            selected={selected}
                            onSelect={setSelected}
                        />
                    )}
                </div>
                {selected.size === 0 && (
                    <Button
                        size="lg"
                        className="absolute right-4 bottom-4 h-12 rounded-full px-5 shadow-lg md:hidden"
                        onClick={() => compose.open()}
                    >
                        <PenSquare data-icon="inline-start" />
                        Compose
                    </Button>
                )}
            </section>

            {(threadId || split) && (
                <section
                    aria-label="Conversation"
                    className={cn("min-h-0 min-w-0 flex-1 flex-col", threadId ? "flex" : "hidden lg:flex")}
                >
                    {threadId ? (
                        <ThreadView
                            key={threadId}
                            threadId={threadId}
                            onBack={() => openThread(null)}
                            onPrevious={index > 0 ? () => move(-1) : undefined}
                            onNext={index >= 0 && index < threads.length - 1 ? () => move(1) : undefined}
                            teamNames={teamNames}
                            alwaysShowBack={!split}
                        />
                    ) : (
                        <div className="flex flex-1 items-center justify-center p-6">
                            <EmptyState
                                bordered={false}
                                icon={Mailbox}
                                title={threads.length ? "Pick a conversation" : "Nothing to read here"}
                                description="Press J and K to move through the list, or ? to see every shortcut."
                            />
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
