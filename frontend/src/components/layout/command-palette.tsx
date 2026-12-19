"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Building2, FileText, Keyboard, Mail, PenSquare, RefreshCw, SunMoon, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useState } from "react";
import {
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandShortcut,
} from "@/components/ui/command";
import { useSyncAction } from "@/components/layout/mailbox-status";
import { ALL_NAV_ITEMS } from "@/config/navigation";
import { useCompose } from "@/features/compose/compose-provider";
import { FOLDERS } from "@/features/inbox/folders";
import { useDebounced } from "@/hooks/use-debounced";
import { api } from "@/lib/api";
import { STAGE_LABELS } from "@/lib/labels";
import { displayName, listTime } from "@/lib/mail-format";

interface Action {
    id: string;
    label: string;
    icon: React.ElementType;
    shortcut?: string;
    run: () => void;
}

export function CommandPalette({
    open,
    onOpenChange,
    isAdmin,
    onShortcuts,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isAdmin: boolean;
    onShortcuts: () => void;
}) {
    return (
        <CommandDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Search"
            description="Search conversations, contacts, colleges and templates, or run an action."
            className="top-[12vh] sm:max-w-2xl"
        >
            <PaletteBody close={() => onOpenChange(false)} isAdmin={isAdmin} onShortcuts={onShortcuts} />
        </CommandDialog>
    );
}

function PaletteBody({
    close,
    isAdmin,
    onShortcuts,
}: {
    close: () => void;
    isAdmin: boolean;
    onShortcuts: () => void;
}) {
    const router = useRouter();
    const compose = useCompose();
    const sync = useSyncAction();
    const { resolvedTheme, setTheme } = useTheme();
    const [text, setText] = useState("");
    const q = useDebounced(text.trim(), 180);
    const searching = text.trim().length >= 2;
    const results = useQuery({
        queryKey: ["search", q],
        queryFn: () => api.search(q),
        enabled: q.length >= 2,
        staleTime: 15_000,
        placeholderData: keepPreviousData,
    });

    const go = (href: string) => {
        close();
        router.push(href);
    };
    const actions: Action[] = [
        { id: "compose", label: "Compose an email", icon: PenSquare, shortcut: "C", run: () => compose.open() },
        { id: "sync", label: "Sync mail now", icon: RefreshCw, run: sync.run },
        {
            id: "theme",
            label: resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme",
            icon: SunMoon,
            run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
        },
        { id: "shortcuts", label: "Keyboard shortcuts", icon: Keyboard, shortcut: "?", run: onShortcuts },
        ...ALL_NAV_ITEMS.filter((i) => isAdmin || !i.adminOnly).map((i) => ({
            id: i.href,
            label: `Go to ${i.label}`,
            icon: i.icon,
            shortcut: i.shortcut?.toUpperCase(),
            run: () => router.push(i.href),
        })),
        ...FOLDERS.map((f) => ({
            id: `folder-${f.value}`,
            label: `Inbox: ${f.label}`,
            icon: f.icon,
            run: () => router.push(`/inbox?f=${f.value}`),
        })),
    ];
    const needle = text.trim().toLowerCase();
    const shown = needle ? actions.filter((a) => a.label.toLowerCase().includes(needle)) : actions.slice(0, 13);
    const data = searching && q.length >= 2 ? results.data : undefined;
    const found = data
        ? data.threads.length + data.contacts.length + data.organizations.length + data.templates.length
        : 0;

    return (
        <Command shouldFilter={false} loop>
            <CommandInput
                value={text}
                onValueChange={setText}
                placeholder="Search mail, people, colleges, templates or actions…"
            />
            <CommandList className="max-h-[min(28rem,60svh)]">
                {shown.length === 0 && found === 0 && (
                    <CommandEmpty>
                        {results.isError
                            ? "Search isn’t available right now."
                            : results.isFetching || q !== text.trim()
                              ? "Searching…"
                              : `Nothing matches “${text.trim()}”.`}
                    </CommandEmpty>
                )}
                {data && data.threads.length > 0 && (
                    <CommandGroup heading="Conversations">
                        {data.threads.map((t) => (
                            <CommandItem key={t.id} value={`t-${t.id}`} onSelect={() => go(`/inbox?f=all&t=${t.id}`)}>
                                <Mail aria-hidden />
                                <span className="min-w-0 flex-1 truncate">
                                    <span className={t.unread ? "font-semibold" : undefined}>{t.subject}</span>
                                    <span className="text-muted-foreground">
                                        {" "}
                                        · {t.participants.map(displayName).slice(0, 2).join(", ")}
                                    </span>
                                </span>
                                <CommandShortcut className="tracking-normal">
                                    {listTime(t.lastMessageAt)}
                                </CommandShortcut>
                            </CommandItem>
                        ))}
                        <CommandItem
                            value="all-threads"
                            onSelect={() => go(`/inbox?f=all&q=${encodeURIComponent(text.trim())}`)}
                        >
                            <Mail aria-hidden className="opacity-0" />
                            See every conversation matching “{text.trim()}”
                        </CommandItem>
                    </CommandGroup>
                )}
                {data && data.contacts.length > 0 && (
                    <CommandGroup heading="Contacts">
                        {data.contacts.map((c) => (
                            <CommandItem key={c.id} value={`c-${c.id}`} onSelect={() => go(`/contacts/${c.id}`)}>
                                <UserRound aria-hidden />
                                <span className="min-w-0 flex-1 truncate">
                                    {c.name || c.email}
                                    <span className="text-muted-foreground"> · {c.designation || c.email}</span>
                                </span>
                                <CommandShortcut className="tracking-normal">{STAGE_LABELS[c.stage]}</CommandShortcut>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
                {data && data.organizations.length > 0 && (
                    <CommandGroup heading="Colleges">
                        {data.organizations.map((o) => (
                            <CommandItem key={o.id} value={`o-${o.id}`} onSelect={() => go(`/organizations/${o.id}`)}>
                                <Building2 aria-hidden />
                                <span className="truncate">
                                    {o.name}
                                    {o.city && <span className="text-muted-foreground"> · {o.city}</span>}
                                </span>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
                {data && data.templates.length > 0 && (
                    <CommandGroup heading="Templates">
                        {data.templates.map((t) => (
                            <CommandItem
                                key={t.id}
                                value={`tpl-${t.id}`}
                                onSelect={() => go(`/templates?q=${encodeURIComponent(t.name)}`)}
                            >
                                <FileText aria-hidden />
                                <span className="truncate">
                                    {t.name}
                                    <span className="text-muted-foreground"> · {t.subject}</span>
                                </span>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
                {shown.length > 0 && (
                    <CommandGroup heading="Actions">
                        {shown.map((a) => (
                            <CommandItem
                                key={a.id}
                                value={a.id}
                                onSelect={() => {
                                    close();
                                    a.run();
                                }}
                            >
                                <a.icon aria-hidden />
                                {a.label}
                                {a.shortcut && <CommandShortcut>{a.shortcut}</CommandShortcut>}
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}
            </CommandList>
        </Command>
    );
}
