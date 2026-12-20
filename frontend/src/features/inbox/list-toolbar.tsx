"use client";

import {
    Archive,
    ArchiveRestore,
    ArrowDownWideNarrow,
    ArrowUpNarrowWide,
    ChevronDown,
    Clock3,
    ListFilter,
    MailOpen,
    MailQuestion,
    RefreshCw,
    Search,
    Star,
    X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DatePicker } from "@/components/common/date-picker";
import { IconButton } from "@/components/common/icon-button";
import { OptionSelect } from "@/components/common/option-select";
import { Tip } from "@/components/common/tip";
import { useSyncAction } from "@/components/layout/mailbox-status";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBulkThreads, useMailbox, useThreadCounts } from "@/hooks/use-mail";
import { errorMessage, type Intent, type TeamMember, type Thread, type ThreadPatch } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { INTENT_LABELS, options } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { FOLDERS, type FolderInfo, type InboxFolder } from "./folders";
import { SnoozeMenu } from "./snooze-menu";

export interface InboxParams {
    q: string;
    by: string;
    from: string;
    after: string;
    until: string;
    attachments: boolean;
    unread: boolean;
    intent: Intent | "";
    sort: "newest" | "oldest";
}

const ANY = "any";

export function ListToolbar({
    folder,
    params,
    team,
    onFolder,
    onChange,
    threads,
    selected,
    onSelect,
}: {
    folder: FolderInfo;
    params: InboxParams;
    team: TeamMember[];
    onFolder: (folder: InboxFolder) => void;
    onChange: (patch: Record<string, string | null>) => void;
    threads: Thread[];
    selected: Set<string>;
    onSelect: (ids: Set<string>) => void;
}) {
    const { data: counts } = useThreadCounts();
    const { data: mailbox } = useMailbox();
    const sync = useSyncAction();
    const isDrafts = folder.value === "drafts";
    const count =
        folder.value === "needs_reply" ? counts?.needs_reply : folder.value === "unread" ? counts?.unread : undefined;

    const chips = [
        params.from && { key: "from", label: `From: ${params.from}` },
        params.by && { key: "by", label: `Sent by ${team.find((m) => m.id === params.by)?.name ?? "teammate"}` },
        params.after && { key: "after", label: `After ${formatDate(`${params.after}T12:00:00`)}` },
        params.until && { key: "until", label: `Before ${formatDate(`${params.until}T12:00:00`)}` },
        params.attachments && { key: "att", label: "Has attachments" },
        params.unread && { key: "un", label: "Unread only" },
        params.intent && { key: "intent", label: INTENT_LABELS[params.intent] },
    ].filter((c): c is { key: string; label: string } => Boolean(c));

    return (
        <div className="shrink-0 space-y-2 border-b px-3 py-2">
            {selected.size > 0 ? (
                <BulkBar threads={threads} selected={selected} onSelect={onSelect} />
            ) : (
                <div className="flex h-7 items-center gap-1">
                    {!isDrafts && (
                        <Checkbox
                            className="mr-1.5"
                            checked={false}
                            disabled={threads.length === 0}
                            onCheckedChange={() => onSelect(new Set(threads.map((t) => t.id)))}
                            aria-label="Select all loaded conversations"
                        />
                    )}
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="-ml-1 gap-1 px-1.5 text-sm font-semibold"
                                />
                            }
                        >
                            {folder.label}
                            {count !== undefined && count > 0 && (
                                <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
                            )}
                            <ChevronDown aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="min-w-44">
                            {FOLDERS.map((f) => (
                                <DropdownMenuItem key={f.value} onClick={() => onFolder(f.value)}>
                                    <f.icon aria-hidden />
                                    {f.label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <div className="ml-auto flex items-center">
                        {!isDrafts && (
                            <IconButton
                                label={params.sort === "oldest" ? "Oldest first" : "Newest first"}
                                onClick={() => onChange({ sort: params.sort === "oldest" ? null : "oldest" })}
                            >
                                {params.sort === "oldest" ? (
                                    <ArrowUpNarrowWide aria-hidden />
                                ) : (
                                    <ArrowDownWideNarrow aria-hidden />
                                )}
                            </IconButton>
                        )}
                        <IconButton
                            label="Check for new mail"
                            onClick={sync.run}
                            disabled={sync.isPending || mailbox?.status !== "connected"}
                        >
                            <RefreshCw className={cn(sync.isPending && "animate-spin")} aria-hidden />
                        </IconButton>
                    </div>
                </div>
            )}
            {!isDrafts && (
                <>
                    <div className="flex items-center gap-1.5">
                        <SearchBox key={params.q} value={params.q} onSearch={(q) => onChange({ q: q || null })} />
                        <FilterPopover params={params} team={team} onChange={onChange} active={chips.length > 0} />
                    </div>
                    {chips.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                            {chips.map((c) => (
                                <Button
                                    key={c.key}
                                    variant="secondary"
                                    size="xs"
                                    className="max-w-full rounded-full font-normal"
                                    onClick={() => onChange({ [c.key]: null })}
                                    aria-label={`Remove filter: ${c.label}`}
                                >
                                    <span className="truncate">{c.label}</span>
                                    <X aria-hidden />
                                </Button>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
    const [text, setText] = useState(value);
    useEffect(() => {
        const next = text.trim();
        if (next === value) return;
        const timer = setTimeout(() => onSearch(next), 400);
        return () => clearTimeout(timer);
    });
    return (
        <InputGroup className="flex-1">
            <InputGroupAddon>
                <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
                id="inbox-search"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter") onSearch(text.trim());
                    if (e.key === "Escape") e.currentTarget.blur();
                }}
                placeholder="Filter this list"
                aria-label="Search conversations"
                autoFocus={
                    Boolean(value) && typeof document !== "undefined" && document.activeElement === document.body
                }
            />
            {text && (
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        aria-label="Clear search"
                        onClick={() => {
                            setText("");
                            onSearch("");
                        }}
                    >
                        <X aria-hidden />
                    </InputGroupButton>
                </InputGroupAddon>
            )}
        </InputGroup>
    );
}

function FilterPopover({
    params,
    team,
    onChange,
    active,
}: {
    params: InboxParams;
    team: TeamMember[];
    onChange: (patch: Record<string, string | null>) => void;
    active: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState(params);
    const set = <K extends keyof InboxParams>(key: K, value: InboxParams[K]) =>
        setForm((f) => ({ ...f, [key]: value }));
    const apply = () => {
        onChange({
            from: form.from.trim() || null,
            by: form.by || null,
            after: form.after || null,
            until: form.until || null,
            att: form.attachments ? "1" : null,
            un: form.unread ? "1" : null,
            intent: form.intent || null,
        });
        setOpen(false);
    };

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                if (next) setForm(params);
                setOpen(next);
            }}
        >
            <Tip label="Filters">
                <PopoverTrigger
                    render={
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Filters"
                            className={cn("relative", active && "border-info text-info")}
                        />
                    }
                >
                    <ListFilter aria-hidden />
                </PopoverTrigger>
            </Tip>
            <PopoverContent align="end" className="w-80">
                <form
                    className="space-y-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        apply();
                    }}
                >
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="f-from">From</FieldLabel>
                        <Input
                            id="f-from"
                            value={form.from}
                            onChange={(e) => set("from", e.target.value)}
                            placeholder="Name, email or domain"
                        />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                        <Field className="gap-1.5">
                            <FieldLabel htmlFor="f-after">After</FieldLabel>
                            <DatePicker
                                id="f-after"
                                label="After"
                                clearable
                                max={form.until || undefined}
                                value={form.after}
                                onChange={(v) => set("after", v)}
                            />
                        </Field>
                        <Field className="gap-1.5">
                            <FieldLabel htmlFor="f-until">Before</FieldLabel>
                            <DatePicker
                                id="f-until"
                                label="Before"
                                clearable
                                min={form.after || undefined}
                                value={form.until}
                                onChange={(v) => set("until", v)}
                            />
                        </Field>
                    </div>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="f-by">Handled by</FieldLabel>
                        <OptionSelect
                            id="f-by"
                            value={form.by || ANY}
                            onChange={(v) => set("by", v === ANY ? "" : v)}
                            options={[
                                { value: ANY, label: "Anyone" },
                                ...team.map((m) => ({ value: m.id, label: m.name })),
                            ]}
                            className="w-full"
                        />
                    </Field>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="f-intent">Client’s reply is about</FieldLabel>
                        <OptionSelect
                            id="f-intent"
                            value={form.intent || ANY}
                            onChange={(v) => set("intent", v === ANY ? "" : (v as Intent))}
                            options={[{ value: ANY, label: "Anything" }, ...options(INTENT_LABELS)]}
                            className="w-full"
                        />
                    </Field>
                    <div className="flex gap-4 text-sm">
                        <Label className="font-normal">
                            <Checkbox
                                checked={form.attachments}
                                onCheckedChange={(v) => set("attachments", Boolean(v))}
                            />
                            Has attachments
                        </Label>
                        <Label className="font-normal">
                            <Checkbox checked={form.unread} onCheckedChange={(v) => set("unread", Boolean(v))} />
                            Unread only
                        </Label>
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                onChange({
                                    from: null,
                                    by: null,
                                    after: null,
                                    until: null,
                                    att: null,
                                    un: null,
                                    intent: null,
                                });
                                setOpen(false);
                            }}
                        >
                            Clear
                        </Button>
                        <Button type="submit" size="sm">
                            Show results
                        </Button>
                    </div>
                </form>
            </PopoverContent>
        </Popover>
    );
}

function BulkBar({
    threads,
    selected,
    onSelect,
}: {
    threads: Thread[];
    selected: Set<string>;
    onSelect: (ids: Set<string>) => void;
}) {
    const bulk = useBulkThreads();
    const chosen = threads.filter((t) => selected.has(t.id));
    const anyUnread = chosen.some((t) => t.unread);
    const allStarred = chosen.length > 0 && chosen.every((t) => t.starred);
    const allClosed = chosen.length > 0 && chosen.every((t) => t.state === "closed");
    const all = threads.length > 0 && threads.every((t) => selected.has(t.id));

    const run = (patch: ThreadPatch, done: string, undo?: ThreadPatch) => {
        const ids = [...selected].slice(0, 100);
        bulk.mutate(
            { ids, patch },
            {
                onSuccess: (r) => {
                    onSelect(new Set());
                    if (r.failed) toast.warning(`${r.updated} updated, ${r.failed} couldn’t be changed`);
                    else
                        toast.success(`${r.updated} ${done}`, {
                            action: undo
                                ? { label: "Undo", onClick: () => bulk.mutate({ ids, patch: undo }) }
                                : undefined,
                        });
                },
                onError: (e) => toast.error(errorMessage(e)),
            },
        );
    };

    return (
        <div className="flex h-7 items-center gap-0.5">
            <Checkbox
                className="mr-1.5"
                checked={all}
                indeterminate={!all}
                onCheckedChange={() => onSelect(all ? new Set() : new Set(threads.map((t) => t.id)))}
                aria-label={all ? "Clear selection" : "Select all loaded conversations"}
            />
            <span className="mr-auto truncate text-sm font-medium">{selected.size} selected</span>
            <IconButton
                label={anyUnread ? "Mark as read" : "Mark as unread"}
                disabled={bulk.isPending}
                onClick={() =>
                    run({ unread: !anyUnread }, anyUnread ? "marked as read" : "marked as unread", {
                        unread: anyUnread,
                    })
                }
            >
                {anyUnread ? <MailOpen aria-hidden /> : <MailQuestion aria-hidden />}
            </IconButton>
            <IconButton
                label={allStarred ? "Remove star" : "Star"}
                disabled={bulk.isPending}
                onClick={() =>
                    run({ starred: !allStarred }, allStarred ? "unstarred" : "starred", { starred: allStarred })
                }
            >
                <Star className={cn(allStarred && "fill-current")} aria-hidden />
            </IconButton>
            <SnoozeMenu
                onPick={(snoozedUntil) => run({ snoozedUntil }, "snoozed", { snoozedUntil: null })}
                trigger={<Button variant="ghost" size="icon-sm" aria-label="Snooze" disabled={bulk.isPending} />}
            >
                <Clock3 aria-hidden />
            </SnoozeMenu>
            <IconButton
                label={allClosed ? "Reopen" : "Close"}
                disabled={bulk.isPending}
                onClick={() => run({ closed: !allClosed }, allClosed ? "reopened" : "closed", { closed: allClosed })}
            >
                {allClosed ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
            </IconButton>
            <IconButton label="Clear selection" onClick={() => onSelect(new Set())}>
                <X aria-hidden />
            </IconButton>
        </div>
    );
}
