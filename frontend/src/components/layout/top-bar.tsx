"use client";

import { Keyboard, Search, WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { IconButton } from "@/components/common/icon-button";
import { Tip } from "@/components/common/tip";
import { AttentionMenu } from "@/components/layout/attention-menu";
import { MailboxStatusMenu } from "@/components/layout/mailbox-status";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { SidebarTrigger } from "@/components/ui/sidebar";

const subscribe = (onChange: () => void) => {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
    };
};
const useOnline = () =>
    useSyncExternalStore(
        subscribe,
        () => navigator.onLine,
        () => true,
    );

export function TopBar({
    title,
    onSearch,
    onShortcuts,
}: {
    title: string;
    onSearch: () => void;
    onShortcuts: () => void;
}) {
    const online = useOnline();
    return (
        <header className="sticky top-0 z-20 shrink-0 border-b bg-background/95 backdrop-blur md:rounded-t-xl">
            <div className="flex h-12 items-center gap-2 px-3">
                <Tip
                    label={
                        <>
                            Toggle sidebar <Kbd>Ctrl B</Kbd>
                        </>
                    }
                    side="bottom"
                >
                    <SidebarTrigger aria-label="Toggle sidebar" />
                </Tip>
                <span className="truncate text-sm font-semibold max-sm:hidden">{title}</span>
                <div className="flex flex-1 justify-center">
                    <Button
                        variant="outline"
                        onClick={onSearch}
                        className="w-full max-w-md justify-start bg-input-background font-normal text-muted-foreground"
                        aria-label="Search"
                    >
                        <Search aria-hidden />
                        <span className="truncate">Search mail, people, colleges…</span>
                        <Kbd className="ml-auto max-md:hidden">Ctrl K</Kbd>
                    </Button>
                </div>
                <MailboxStatusMenu />
                <AttentionMenu />
                <IconButton
                    label="Keyboard shortcuts"
                    shortcut="?"
                    side="bottom"
                    className="max-md:hidden"
                    onClick={onShortcuts}
                >
                    <Keyboard aria-hidden />
                </IconButton>
            </div>
            {!online && (
                <p
                    role="status"
                    className="flex items-center justify-center gap-2 bg-warning px-3 py-1 text-xs font-medium text-warning-foreground"
                >
                    <WifiOff className="size-3.5" aria-hidden />
                    You’re offline. What you write is kept on this computer until the connection returns.
                </p>
            )}
        </header>
    );
}
