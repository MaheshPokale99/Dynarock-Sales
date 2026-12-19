"use client";

import { RefreshCw, Settings } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMe } from "@/hooks/use-auth";
import { useMailbox, useSyncNow } from "@/hooks/use-mail";
import { errorMessage, type MailboxStatus } from "@/lib/api";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

const STALE_MS = 15 * 60_000;

const STATUS_TEXT: Record<MailboxStatus["status"], string> = {
    connected: "Connected",
    disconnected: "Not connected",
    error: "Needs attention",
    not_configured: "Not set up",
};

export function useSyncAction() {
    const sync = useSyncNow();
    const run = () =>
        sync.mutate(undefined, {
            onSuccess: (r) =>
                toast.success(r.added ? `${r.added} new message${r.added === 1 ? "" : "s"}` : "Mail is up to date"),
            onError: (e) => toast.error(errorMessage(e)),
        });
    return { run, isPending: sync.isPending };
}

const isStale = (mailbox: MailboxStatus) =>
    !mailbox.lastSyncAt || Date.now() - Date.parse(mailbox.lastSyncAt) > STALE_MS;

export function MailboxStatusMenu() {
    const { data: mailbox, isError } = useMailbox();
    const { data: me } = useMe();
    const sync = useSyncAction();

    const connected = mailbox?.status === "connected";
    const stale = connected && isStale(mailbox);
    const tone =
        isError || mailbox?.status === "error" ? "bg-destructive" : !connected || stale ? "bg-warning" : "bg-success";
    const summary = isError
        ? "Server unreachable"
        : !mailbox
          ? "Checking mail…"
          : connected
            ? mailbox.lastSyncAt
                ? `Synced ${timeAgo(mailbox.lastSyncAt)}`
                : "Connected"
            : STATUS_TEXT[mailbox.status];

    return (
        <Popover>
            <PopoverTrigger
                render={<Button variant="ghost" size="sm" className="gap-2 font-normal text-muted-foreground" />}
                aria-label={`Mailbox: ${summary}`}
            >
                <span className={cn("size-2 rounded-full", tone)} aria-hidden />
                <span className="max-lg:hidden">{summary}</span>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
                <div>
                    <p className="truncate text-sm font-medium">{mailbox?.address ?? "Shared mailbox"}</p>
                    <p className="text-xs text-muted-foreground">
                        {isError ? "The server isn’t responding." : mailbox ? STATUS_TEXT[mailbox.status] : "Checking…"}
                        {mailbox?.lastSyncAt ? ` · last sync ${timeAgo(mailbox.lastSyncAt)}` : ""}
                    </p>
                </div>
                {mailbox?.lastError && <p className="text-xs text-destructive">{mailbox.lastError}</p>}
                {stale && (
                    <p className="text-xs text-muted-foreground">
                        Mail hasn’t synced for a while. New messages may be missing.
                    </p>
                )}
                <div className="flex gap-2">
                    <Button size="sm" onClick={sync.run} disabled={!connected || sync.isPending}>
                        <RefreshCw data-icon="inline-start" className={cn(sync.isPending && "animate-spin")} />
                        Sync now
                    </Button>
                    {me?.role === "admin" && (
                        <Button
                            size="sm"
                            variant="outline"
                            nativeButton={false}
                            render={<Link href="/settings?s=mailbox" />}
                        >
                            <Settings data-icon="inline-start" />
                            Mailbox settings
                        </Button>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
