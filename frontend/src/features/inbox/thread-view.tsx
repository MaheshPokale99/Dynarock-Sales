"use client";

import {
    Archive,
    ArchiveRestore,
    ArrowLeft,
    ChevronDown,
    ChevronUp,
    Clock3,
    FilePen,
    Forward,
    MailQuestion,
    PanelRight,
    Pin,
    PinOff,
    Reply,
    ReplyAll,
    Sparkles,
    Star,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/common/icon-button";
import { IntentBadge } from "@/components/common/intent-badge";
import { ErrorState } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useAiStatus, useSuggestions, useSuggestReply } from "@/hooks/use-ai";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { useDrafts, useMailbox, useThread, useUpdateThread } from "@/hooks/use-mail";
import { usePreferences, useUpdatePreferences } from "@/hooks/use-preferences";
import { errorMessage, type ComposeMode, type Message, type ThreadPatch } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { THREAD_STATE_LABELS } from "@/lib/labels";
import { displayName, replyAllCount, replyRecipients, subjectFor } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { SuggestionCard } from "../approvals/suggestion-card";
import { ComposeForm } from "../compose/compose-form";
import { useCompose } from "../compose/compose-provider";
import { initFromDraft, type ComposeInit } from "../compose/compose-types";
import { rememberNames } from "../compose/recipient-input";
import { AutomationPanel } from "./automation-panel";
import { ContactPanel } from "./contact-panel";
import { MessageCard } from "./message-card";
import { SnoozeMenu } from "./snooze-menu";

export function ThreadView({
    threadId,
    onBack,
    onPrevious,
    onNext,
    teamNames,
    alwaysShowBack,
}: {
    threadId: string;
    onBack: () => void;
    onPrevious?: () => void;
    onNext?: () => void;
    teamNames: Map<string, string>;
    alwaysShowBack: boolean;
}) {
    const { data, isPending, isError, error, refetch } = useThread(threadId);
    const preferences = usePreferences();
    const savePreferences = useUpdatePreferences();
    const { data: mailbox } = useMailbox();
    const { data: drafts } = useDrafts();
    const { data: ai } = useAiStatus();
    const { data: pending } = useSuggestions({ threadId, status: "pending" });
    const suggest = useSuggestReply();
    const update = useUpdateThread();
    const compose = useCompose();
    const [toggled, setToggled] = useState<Map<string, boolean>>(new Map());
    const [reply, setReply] = useState<ComposeInit | null>(null);
    const [panelOpen, setPanelOpen] = useState(false);
    const replyRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    const thread = data?.thread;
    const messages = data?.messages ?? [];
    const last = messages.at(-1);
    const suggestion = pending?.[0];
    const draft = drafts?.find((d) => d.threadId === threadId && d.mode !== "new");
    const address = mailbox?.address ?? "";

    const markRead = useRef(false);
    const unread = thread?.unread ?? false;
    const { markReadDelay } = preferences;
    const { mutate } = update;
    useEffect(() => {
        if (!unread || markRead.current || markReadDelay < 0) return;
        const timer = setTimeout(() => {
            markRead.current = true;
            mutate({ id: threadId, patch: { unread: false }, quiet: true });
        }, markReadDelay * 1000);
        return () => clearTimeout(timer);
    }, [unread, markReadDelay, threadId, mutate]);

    const loaded = messages.length > 0;
    const newestFirst = preferences.messageOrder === "newest";
    useEffect(() => {
        if (loaded && !newestFirst) bottomRef.current?.scrollIntoView({ block: "start" });
    }, [loaded, newestFirst]);

    useEffect(() => {
        if (reply) replyRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [reply]);

    const startReply = (mode: ComposeMode, base: Message | undefined = last) => {
        if (!thread || !base) return;
        rememberNames([base.from, ...base.to, ...base.cc]);
        setReply({
            mode,
            threadId: thread.id,
            replyToMessageId: base.id,
            ...replyRecipients(mode, base, address),
            subject: subjectFor(mode, thread.subject),
        });
    };

    const run = (patch: ThreadPatch, done: string, undo?: ThreadPatch) =>
        update.mutate(
            { id: threadId, patch },
            {
                onSuccess: () =>
                    toast.success(done, {
                        action: undo
                            ? { label: "Undo", onClick: () => update.mutate({ id: threadId, patch: undo }) }
                            : undefined,
                    }),
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    const closed = thread?.state === "closed";
    const canReplyAll = last ? replyAllCount(last, address) > 1 : false;
    const markUnread = () => {
        markRead.current = true;
        run({ unread: true }, "Marked as unread");
        onBack();
    };
    const toggleClosed = () => {
        run({ closed: !closed }, closed ? "Conversation reopened" : "Conversation closed", { closed });
        if (!closed) (onNext ?? onBack)();
    };

    useHotkeys(
        {
            r: () => startReply("reply"),
            a: () => startReply(canReplyAll ? "reply_all" : "reply"),
            f: () => startReply("forward"),
            u: markUnread,
            e: toggleClosed,
        },
        Boolean(thread),
    );

    if (isError)
        return (
            <div className="p-4">
                <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
            </div>
        );
    if (isPending || !thread) {
        return (
            <div className="space-y-3 p-4" role="status" aria-label="Loading conversation">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-14 w-full rounded-lg" />
                <Skeleton className="h-64 w-full rounded-lg" />
            </div>
        );
    }

    const ordered = newestFirst ? [...messages].reverse() : messages;
    const contacts = data?.contacts ?? [];
    const replyAllFirst = preferences.replyBehaviour === "reply_all" && canReplyAll;

    const composer = reply && (
        <div ref={replyRef} className="scroll-m-3">
            <ComposeForm
                key={`${reply.mode}-${reply.replyToMessageId}-${reply.draftId ?? ""}`}
                init={reply}
                variant="inline"
                onDone={() => setReply(null)}
                onPopOut={(init) => {
                    setReply(null);
                    compose.open(init);
                }}
            />
        </div>
    );

    const extras = (
        <>
            <AutomationPanel
                threadId={thread.id}
                canStart={thread.state === "awaiting_reply" && Boolean(thread.lastOutboundAt)}
            />
            {!reply && suggestion && (
                <SuggestionCard key={suggestion.id} suggestion={suggestion} showThreadLink={false} />
            )}
        </>
    );

    return (
        <div className="@container flex min-h-0 flex-1 flex-col">
            <header className="shrink-0 border-b bg-card px-3 pt-1.5 pb-2">
                <div className="flex h-8 items-center gap-0.5">
                    <IconButton
                        label="Back to the list"
                        shortcut="Esc"
                        onClick={onBack}
                        className={cn(!alwaysShowBack && "lg:hidden")}
                    >
                        <ArrowLeft aria-hidden />
                    </IconButton>
                    <IconButton
                        label={closed ? "Reopen" : "Close conversation"}
                        shortcut="E"
                        onClick={toggleClosed}
                        disabled={update.isPending}
                    >
                        {closed ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
                    </IconButton>
                    <SnoozeMenu
                        snoozed={Boolean(thread.snoozedUntil)}
                        onPick={(snoozedUntil) =>
                            run(
                                { snoozedUntil },
                                snoozedUntil ? `Snoozed until ${whenLabel(snoozedUntil)}` : "Back in the inbox",
                                { snoozedUntil: thread.snoozedUntil },
                            )
                        }
                        trigger={<Button variant="ghost" size="icon-sm" aria-label="Snooze" title="Snooze" />}
                    >
                        <Clock3 aria-hidden />
                    </SnoozeMenu>
                    <IconButton label="Mark as unread" shortcut="U" onClick={markUnread}>
                        <MailQuestion aria-hidden />
                    </IconButton>
                    <IconButton
                        label={thread.starred ? "Remove star" : "Star"}
                        shortcut="S"
                        aria-pressed={thread.starred}
                        onClick={() => update.mutate({ id: thread.id, patch: { starred: !thread.starred } })}
                    >
                        <Star className={cn(thread.starred && "fill-amber-400 text-amber-500")} aria-hidden />
                    </IconButton>
                    <IconButton
                        label={thread.pinned ? "Unpin for everyone" : "Pin to the top for everyone"}
                        aria-pressed={thread.pinned}
                        onClick={() =>
                            run({ pinned: !thread.pinned }, thread.pinned ? "Unpinned" : "Pinned to the top")
                        }
                    >
                        {thread.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                    </IconButton>
                    <div className="ml-auto flex items-center gap-0.5">
                        <IconButton label="Previous" shortcut="K" onClick={onPrevious} disabled={!onPrevious}>
                            <ChevronUp aria-hidden />
                        </IconButton>
                        <IconButton label="Next" shortcut="J" onClick={onNext} disabled={!onNext}>
                            <ChevronDown aria-hidden />
                        </IconButton>
                        <IconButton label="Contact details" className="@4xl:hidden" onClick={() => setPanelOpen(true)}>
                            <PanelRight aria-hidden />
                        </IconButton>
                        <IconButton
                            label={preferences.contactPanel ? "Hide contact details" : "Show contact details"}
                            className={cn("hidden @4xl:inline-flex", preferences.contactPanel && "bg-muted")}
                            aria-pressed={preferences.contactPanel}
                            onClick={() => savePreferences.mutate({ contactPanel: !preferences.contactPanel })}
                        >
                            <PanelRight aria-hidden />
                        </IconButton>
                    </div>
                </div>
                <div className="px-1.5">
                    <h1
                        className="mt-1 line-clamp-2 font-heading text-base leading-snug font-semibold"
                        title={thread.subject}
                    >
                        {thread.subject || "(no subject)"}
                    </h1>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <Badge variant={thread.state === "needs_reply" ? "default" : "outline"}>
                            {THREAD_STATE_LABELS[thread.state]}
                        </Badge>
                        {thread.latestIntent && <IntentBadge intent={thread.latestIntent} />}
                        {thread.snoozedUntil && (
                            <Badge variant="outline">
                                <Clock3 aria-hidden />
                                Snoozed until {whenLabel(thread.snoozedUntil)}
                            </Badge>
                        )}
                        <span className="min-w-0 truncate">
                            {thread.participants.map(displayName).join(", ") || "No one yet"}
                        </span>
                    </div>
                    {thread.aiSummary && (
                        <p className="mt-1.5 flex gap-1.5 text-xs text-muted-foreground">
                            <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            <span className="line-clamp-2">{thread.aiSummary}</span>
                        </p>
                    )}
                </div>
            </header>

            <div className="flex min-h-0 min-w-0 flex-1">
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                        {newestFirst && composer}
                        {newestFirst && extras}
                        {ordered.map((m) => (
                            <div key={m.id} ref={m.id === last?.id ? bottomRef : undefined} className="scroll-m-3">
                                <MessageCard
                                    message={m}
                                    teamNames={teamNames}
                                    expanded={toggled.get(m.id) ?? m.id === last?.id}
                                    canReplyAll={replyAllCount(m, address) > 1}
                                    onReply={(mode) => startReply(mode, m)}
                                    onToggle={() =>
                                        setToggled((map) =>
                                            new Map(map).set(m.id, !(map.get(m.id) ?? m.id === last?.id)),
                                        )
                                    }
                                />
                            </div>
                        ))}
                        {!newestFirst && extras}
                        {!newestFirst && composer}
                    </div>

                    {!reply && last && (
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t bg-card px-3 py-2">
                            {draft && (
                                <Button size="sm" onClick={() => setReply(initFromDraft(draft))}>
                                    <FilePen data-icon="inline-start" />
                                    Continue draft
                                </Button>
                            )}
                            {replyAllFirst && (
                                <Button
                                    size="sm"
                                    variant={draft ? "outline" : "default"}
                                    onClick={() => startReply("reply_all")}
                                >
                                    <ReplyAll data-icon="inline-start" />
                                    Reply all
                                </Button>
                            )}
                            <Button
                                size="sm"
                                variant={draft || replyAllFirst ? "outline" : "default"}
                                onClick={() => startReply("reply")}
                            >
                                <Reply data-icon="inline-start" />
                                Reply
                            </Button>
                            {canReplyAll && !replyAllFirst && (
                                <Button size="sm" variant="outline" onClick={() => startReply("reply_all")}>
                                    <ReplyAll data-icon="inline-start" />
                                    Reply all
                                </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => startReply("forward")}>
                                <Forward data-icon="inline-start" />
                                Forward
                            </Button>
                            {ai?.enabled && !suggestion && last.direction === "inbound" && !closed && (
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={suggest.isPending}
                                    onClick={() =>
                                        suggest.mutate(thread.id, {
                                            onSuccess: () => toast.success("Suggested reply ready"),
                                            onError: (e) =>
                                                toast.error("AI couldn’t write a reply", {
                                                    description: errorMessage(e),
                                                }),
                                        })
                                    }
                                >
                                    {suggest.isPending ? (
                                        <Spinner data-icon="inline-start" />
                                    ) : (
                                        <Sparkles data-icon="inline-start" />
                                    )}
                                    {suggest.isPending ? "Writing…" : "Suggest a reply"}
                                </Button>
                            )}
                        </div>
                    )}
                </div>
                {preferences.contactPanel && (
                    <ContactPanel
                        contacts={contacts}
                        threadId={thread.id}
                        className="hidden w-64 shrink-0 overflow-y-auto border-l bg-card @4xl:block"
                    />
                )}
            </div>

            <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
                <SheetContent side="right" className="w-[min(20rem,90vw)] gap-0 overflow-y-auto">
                    <SheetHeader>
                        <SheetTitle>Contact details</SheetTitle>
                    </SheetHeader>
                    <ContactPanel contacts={contacts} threadId={thread.id} />
                </SheetContent>
            </Sheet>
        </div>
    );
}
