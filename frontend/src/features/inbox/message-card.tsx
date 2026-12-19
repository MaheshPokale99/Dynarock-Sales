"use client";

import { ChevronDown, EllipsisVertical, Forward, Paperclip, Reply, ReplyAll, Sparkles } from "lucide-react";
import { IntentBadge } from "@/components/common/intent-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Address, ComposeMode, Message } from "@/lib/api";
import { displayName, fullTime, listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { MessageAttachments } from "./attachments";
import { EmailBody } from "./email-body";

function Source({ message, teamNames }: { message: Message; teamNames: Map<string, string> }) {
    if (message.isAutoReply) return <Badge variant="outline">Auto-reply</Badge>;
    if (message.direction === "inbound") return null;
    if (message.origin === "app_followup") return <Badge variant="secondary">Follow-up</Badge>;
    if (!message.sentByUserId) return <Badge variant="outline">Sent from Gmail</Badge>;
    return teamNames.has(message.sentByUserId) ? null : <Badge variant="secondary">Sent by a teammate</Badge>;
}

const names = (list: Address[]) => {
    const shown = list.map(displayName);
    return shown.length > 3 ? `${shown.slice(0, 3).join(", ")} +${shown.length - 3}` : shown.join(", ");
};

const full = (a: Address) => (a.name ? `${a.name} <${a.email}>` : a.email);

function Recipients({ message }: { message: Message }) {
    const rows: [string, string][] = [
        ["From", full(message.from)],
        ["To", message.to.map(full).join(", ")],
        ["Cc", message.cc.map(full).join(", ")],
        ["Bcc", message.bcc.map(full).join(", ")],
        ["Date", fullTime(message.sentAt)],
        ["Subject", message.subject],
    ];
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        variant="ghost"
                        size="xs"
                        className="h-5 max-w-full px-1.5 font-normal text-muted-foreground"
                        aria-label="Show recipients"
                    />
                }
            >
                <span className="truncate">to {names([...message.to, ...message.cc]) || "no one"}</span>
                <ChevronDown aria-hidden />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))]">
                <dl className="grid grid-cols-[4rem_1fr] gap-x-2 gap-y-1 text-xs">
                    {rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="text-right text-muted-foreground">{label}</dt>
                                <dd className="[overflow-wrap:anywhere]">{value}</dd>
                            </div>
                        ))}
                </dl>
            </PopoverContent>
        </Popover>
    );
}

export function MessageCard({
    message,
    expanded,
    onToggle,
    onReply,
    canReplyAll,
    teamNames,
}: {
    message: Message;
    expanded: boolean;
    onToggle: () => void;
    onReply: (mode: ComposeMode) => void;
    canReplyAll: boolean;
    teamNames: Map<string, string>;
}) {
    const outbound = message.direction === "outbound";
    const fromName =
        outbound && message.sentByUserId
            ? (teamNames.get(message.sentByUserId) ?? displayName(message.from))
            : displayName(message.from);

    return (
        <article
            className={cn(
                "overflow-hidden rounded-lg border bg-card",
                outbound && "border-l-[3px] border-l-brand",
                !expanded && "hover:bg-muted/50",
            )}
        >
            <div className="relative flex items-start gap-2.5 px-3 py-2">
                <button
                    type="button"
                    onClick={onToggle}
                    className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    aria-expanded={expanded}
                    aria-label={`${expanded ? "Collapse" : "Expand"} message from ${fromName}`}
                />
                <UserAvatar name={fromName} className="mt-0.5 size-8" />
                <div className="pointer-events-none min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">{fromName}</span>
                        {expanded && !outbound && (
                            <span className="truncate text-xs text-muted-foreground max-sm:hidden">
                                {message.from.email}
                            </span>
                        )}
                        <Source message={message} teamNames={teamNames} />
                    </div>
                    {expanded ? (
                        <div className="pointer-events-auto relative -ml-1.5 w-fit max-w-full">
                            <Recipients message={message} />
                        </div>
                    ) : (
                        <p className="truncate text-xs text-muted-foreground">{message.snippet}</p>
                    )}
                </div>
                <div className="relative flex shrink-0 items-center gap-1">
                    {message.attachments.length > 0 && !expanded && (
                        <Paperclip className="size-3.5 text-muted-foreground" aria-label="Has attachments" />
                    )}
                    <time
                        dateTime={message.sentAt}
                        title={fullTime(message.sentAt)}
                        className="pointer-events-none text-xs text-muted-foreground"
                    >
                        {listTime(message.sentAt)}
                    </time>
                    {expanded && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button variant="ghost" size="icon-sm" aria-label="Message actions" />}
                            >
                                <EllipsisVertical aria-hidden />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="min-w-40">
                                <DropdownMenuItem onClick={() => onReply("reply")}>
                                    <Reply aria-hidden />
                                    Reply
                                </DropdownMenuItem>
                                {canReplyAll && (
                                    <DropdownMenuItem onClick={() => onReply("reply_all")}>
                                        <ReplyAll aria-hidden />
                                        Reply all
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => onReply("forward")}>
                                    <Forward aria-hidden />
                                    Forward
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>

            {expanded && (
                <div className="space-y-2.5 px-3 pb-3 sm:pl-[3.4rem]">
                    {message.classification && message.direction === "inbound" && (
                        <div className="flex items-center gap-2 rounded-md bg-muted/70 px-2.5 py-1.5 text-xs text-muted-foreground">
                            <Sparkles className="size-3.5 shrink-0" aria-hidden />
                            <IntentBadge intent={message.classification.intent} className="bg-card" />
                            <span className="min-w-0">{message.classification.summary}</span>
                        </div>
                    )}
                    <EmailBody html={message.html} messageId={message.id} attachments={message.attachments} />
                    <MessageAttachments message={message} />
                </div>
            )}
        </article>
    );
}
