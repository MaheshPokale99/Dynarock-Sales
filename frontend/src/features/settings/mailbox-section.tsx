"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Mail, RefreshCw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSyncAction } from "@/components/layout/mailbox-status";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { mailKeys, useMailbox } from "@/hooks/use-mail";
import { api, errorMessage } from "@/lib/api";
import { desktop } from "@/lib/desktop";
import { formatFull } from "@/lib/format";
import { timeAgo } from "@/lib/time";
import { SettingRow, SettingsGroup, SettingsSection } from "./setting-row";

const CONNECT_ERRORS: Record<string, string> = {
    access_denied: "Google access wasn’t granted. Try again and allow access.",
    google_error: "Google couldn’t complete the sign-in. Try again in a moment.",
    expired: "The connect link expired. Start again from this page.",
    not_admin: "Only an admin can connect the mailbox.",
    wrong_account: "Sign in to Google with the shared sales mailbox, not a personal account.",
};

const STATUS = {
    connected: { label: "Connected", variant: "secondary" },
    error: { label: "Needs attention", variant: "destructive" },
    disconnected: { label: "Not connected", variant: "outline" },
    not_configured: { label: "Not set up", variant: "outline" },
} as const;

export function MailboxSection() {
    const params = useSearchParams();
    const router = useRouter();
    const { data: mailbox } = useMailbox();
    const qc = useQueryClient();
    const sync = useSyncAction();
    const [connecting, setConnecting] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const disconnect = useMutation({
        mutationFn: api.mailbox.disconnect,
        onSuccess: (status) => {
            qc.setQueryData(mailKeys.mailbox, status);
            toast.success("Mailbox disconnected");
        },
        onError: (e) => toast.error(errorMessage(e)),
    });

    useEffect(() => {
        const result = params.get("mailbox");
        if (!result) return;
        if (result === "connected") toast.success("Mailbox connected. New mail will appear in the inbox.");
        else toast.error(CONNECT_ERRORS[params.get("reason") ?? ""] ?? "Connecting the mailbox failed. Try again.");
        void qc.invalidateQueries({ queryKey: mailKeys.mailbox });
        router.replace("/settings?s=mailbox", { scroll: false });
    }, [params, qc, router]);

    const connect = async () => {
        setConnecting(true);
        try {
            window.location.href = await api.mailbox.connectUrl();
            if (desktop()) {
                toast.info("Finish connecting in your browser, then come back here.");
                setConnecting(false);
            }
        } catch (e) {
            toast.error(errorMessage(e));
            setConnecting(false);
        }
    };

    if (!mailbox) return null;
    const { status } = mailbox;
    const badge = STATUS[status];

    return (
        <SettingsSection
            title="Shared mailbox"
            description="The Google Workspace address the whole team sends from and receives to."
        >
            <SettingsGroup>
                <SettingRow
                    label={mailbox.address}
                    description={
                        status === "connected"
                            ? `Connected${mailbox.connectedBy ? ` by ${mailbox.connectedBy}` : ""}${mailbox.connectedAt ? ` on ${formatFull(mailbox.connectedAt)}` : ""}`
                            : status === "error"
                              ? (mailbox.lastError ?? "Google stopped accepting the connection.")
                              : status === "disconnected"
                                ? `Sign in with the ${mailbox.address} Google account. Other accounts are refused.`
                                : "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and ENCRYPTION_KEY on the server, then restart the API."
                    }
                >
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    {(status === "disconnected" || status === "error") && (
                        <Button size="sm" onClick={() => void connect()} disabled={connecting}>
                            {connecting ? <Spinner data-icon="inline-start" /> : <Mail data-icon="inline-start" />}
                            {status === "error" ? "Reconnect Gmail" : "Connect Gmail"}
                        </Button>
                    )}
                </SettingRow>
                {status === "connected" && (
                    <SettingRow
                        label="New mail"
                        description={
                            mailbox.lastSyncAt
                                ? `Checked ${timeAgo(mailbox.lastSyncAt)}. The server checks by itself, even when nobody is signed in.`
                                : "Not checked yet."
                        }
                    >
                        <Button variant="outline" size="sm" onClick={sync.run} disabled={sync.isPending}>
                            <RefreshCw
                                data-icon="inline-start"
                                className={sync.isPending ? "animate-spin" : undefined}
                            />
                            Check now
                        </Button>
                    </SettingRow>
                )}
                {(status === "connected" || status === "error") && (
                    <SettingRow
                        label="Disconnect"
                        description="Stops sending and receiving for everyone. Conversations stay."
                    >
                        <Button variant="destructive" size="sm" onClick={() => setConfirm(true)}>
                            Disconnect
                        </Button>
                    </SettingRow>
                )}
            </SettingsGroup>
            <AlertDialog open={confirm} onOpenChange={setConfirm}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Disconnect {mailbox.address}?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Nobody can send or receive email in the app until it is connected again. Scheduled emails
                            wait.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep connected</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            onClick={() => {
                                setConfirm(false);
                                disconnect.mutate();
                            }}
                        >
                            Disconnect
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </SettingsSection>
    );
}
