"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorState, PageSkeleton } from "@/components/common/page-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { ShortcutsDialog } from "@/components/layout/shortcuts-dialog";
import { TopBar } from "@/components/layout/top-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ALL_NAV_ITEMS, navItemFor } from "@/config/navigation";
import { ComposeProvider, useCompose } from "@/features/compose/compose-provider";
import { useMe } from "@/hooks/use-auth";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { useMailChanges, useThreadCounts } from "@/hooks/use-mail";
import { useMailNotifications } from "@/hooks/use-mail-notifications";
import { useApplyPreferences } from "@/hooks/use-preferences";
import { usePulse } from "@/hooks/use-pulse";
import { errorMessage, type User } from "@/lib/api";
import { desktop } from "@/lib/desktop";
import { useDevice } from "@/lib/device-store";
import { NAVIGATE_EVENT } from "@/lib/mail-notifications";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const { data: me, isPending, isError, error, refetch } = useMe();

    useEffect(() => {
        if (isPending || isError || me) return;
        const here = `${pathname}${window.location.search}`;
        router.replace(`/login?next=${encodeURIComponent(here)}`);
    }, [me, isPending, isError, pathname, router]);

    if (isError) {
        return (
            <main className="mx-auto max-w-lg p-6">
                <ErrorState
                    title="Can’t reach Dynarock Sales"
                    message={errorMessage(error)}
                    onRetry={() => void refetch()}
                />
            </main>
        );
    }
    if (!me) {
        return (
            <main className="mx-auto max-w-7xl p-6">
                <PageSkeleton />
            </main>
        );
    }

    return (
        <ComposeProvider>
            <SignedInShell me={me}>{children}</SignedInShell>
        </ComposeProvider>
    );
}

const safePath = (url: string) => (/^\/(?!\/)/.test(url) ? url : null);

function SignedInShell({ me, children }: { me: User; children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const compose = useCompose();
    const [sidebarOpen, setSidebarOpen] = useDevice("dynarock.sidebar", true);
    const [search, setSearch] = useState(false);
    const [shortcuts, setShortcuts] = useState(false);
    const { data: counts } = useThreadCounts();
    const formatKey = useApplyPreferences(me.preferences);
    usePulse();
    useMailChanges();
    useMailNotifications(me.id, me.preferences);

    const section = navItemFor(pathname);
    const fullBleed = pathname.startsWith("/inbox");

    useHotkeys({
        "mod+k": () => setSearch((open) => !open),
        c: () => compose.open(),
        "?": () => setShortcuts(true),
        ...Object.fromEntries(
            ALL_NAV_ITEMS.filter((i) => i.shortcut).map((i) => [i.shortcut!, () => router.push(i.href)]),
        ),
    });

    useEffect(() => {
        const go = (url: string) => {
            const path = safePath(url);
            if (path) router.push(path);
        };
        const onNavigate = (e: Event) => go((e as CustomEvent<string>).detail);
        window.addEventListener(NAVIGATE_EVENT, onNavigate);
        const bridge = desktop();
        const offNavigate = bridge?.onNavigate?.(go);
        const offCommand = bridge?.onCommand?.((command) => {
            if (command === "compose") compose.open();
            if (command === "search") setSearch(true);
            if (command === "settings") router.push("/settings");
        });
        return () => {
            window.removeEventListener(NAVIGATE_EVENT, onNavigate);
            offNavigate?.();
            offCommand?.();
        };
    }, [router, compose]);

    const unread = counts?.unread ?? 0;
    useEffect(() => {
        void desktop()?.setBadge?.(unread);
    }, [unread]);

    return (
        <SidebarProvider open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <a
                href="#main-content"
                className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
                Skip to content
            </a>
            <AppSidebar user={me} />
            <SidebarInset className="min-w-0 md:border md:border-sidebar-border">
                <TopBar
                    title={section?.label ?? "Dynarock Sales"}
                    onSearch={() => setSearch(true)}
                    onShortcuts={() => setShortcuts(true)}
                />
                <div
                    key={formatKey}
                    id="main-content"
                    tabIndex={-1}
                    className={cn(
                        "min-w-0 flex-1 outline-none",
                        !fullBleed && "w-full max-w-[1680px] px-4 py-4 md:px-5 lg:px-6",
                    )}
                >
                    {section?.adminOnly && me.role !== "admin" ? (
                        <ErrorState title="Admins only" message="Ask an admin if you need access to this page." />
                    ) : (
                        children
                    )}
                </div>
            </SidebarInset>
            <CommandPalette
                open={search}
                onOpenChange={setSearch}
                isAdmin={me.role === "admin"}
                onShortcuts={() => setShortcuts(true)}
            />
            <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
        </SidebarProvider>
    );
}
