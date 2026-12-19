"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { desktop, type DesktopInfo, type DesktopSettings, type DesktopUpdateState } from "@/lib/desktop";
import { SelectRow, SettingRow, SettingsGroup, SettingsSection, SwitchRow } from "./setting-row";

const key = ["desktop-info"];

const UPDATE_TEXT: Record<DesktopUpdateState["status"], string> = {
    unsupported: "Automatic updates aren’t set up for this build. Install a newer version with its setup file.",
    idle: "The app looks for updates by itself.",
    checking: "Looking for updates…",
    current: "You have the latest version.",
    available: "A new version was found.",
    downloading: "Downloading the new version…",
    ready: "A new version is ready. It installs when you restart the app.",
    error: "Couldn’t check for updates.",
};

const ZOOMS = [0.8, 0.9, 1, 1.1, 1.25, 1.5];

const SHORTCUTS: [string, string][] = [
    ["Ctrl + N", "Write an email"],
    ["Ctrl + K", "Search"],
    ["Ctrl + ,", "Settings"],
    ["Ctrl + R", "Reload"],
    ["Ctrl + Plus / Minus / 0", "Zoom"],
    ["F11", "Full screen"],
    ["Ctrl + Q", "Quit"],
];

export function DesktopSection() {
    const qc = useQueryClient();
    const info = useQuery({ queryKey: key, queryFn: () => desktop()!.info!(), staleTime: 0 });

    useEffect(
        () =>
            desktop()?.onUpdateState?.((update) =>
                qc.setQueryData<DesktopInfo>(key, (old) => (old ? { ...old, update } : old)),
            ),
        [qc],
    );

    if (!info.data) return <Skeleton className="h-80 rounded-lg" />;
    const { settings, update, version } = info.data;

    const save = async (patch: Partial<DesktopSettings>) => {
        try {
            const next = await desktop()!.updateSettings!(patch);
            qc.setQueryData<DesktopInfo>(key, (old) => (old ? { ...old, settings: next } : old));
        } catch {
            toast.error("The setting couldn’t be saved");
        }
    };
    const toggle = (name: keyof Omit<DesktopSettings, "zoom">) => (value: boolean) => void save({ [name]: value });
    const busy = update.status === "checking" || update.status === "downloading";

    return (
        <SettingsSection title="Windows app" description="These settings belong to this computer.">
            <SettingsGroup title="Starting and closing">
                <SwitchRow
                    label="Start with Windows"
                    checked={settings.launchOnStartup}
                    onChange={toggle("launchOnStartup")}
                />
                <SwitchRow
                    label="Start hidden in the tray"
                    description="Only when Windows starts the app."
                    checked={settings.startMinimized}
                    onChange={toggle("startMinimized")}
                    disabled={!settings.launchOnStartup}
                />
                <SwitchRow
                    label="Closing the window keeps the app running"
                    description="Mail notifications keep working from the tray. Quit from the tray icon to stop."
                    checked={settings.closeToTray}
                    onChange={toggle("closeToTray")}
                />
                <SwitchRow
                    label="Minimizing hides the window in the tray"
                    checked={settings.minimizeToTray}
                    onChange={toggle("minimizeToTray")}
                />
            </SettingsGroup>
            <SettingsGroup title="Window and notifications">
                <SwitchRow
                    label="Remember window size and position"
                    checked={settings.rememberWindow}
                    onChange={toggle("rememberWindow")}
                />
                <SelectRow
                    label="Zoom"
                    value={String(settings.zoom)}
                    onChange={(v) => void save({ zoom: Number(v) })}
                    options={[...new Set([...ZOOMS, settings.zoom])]
                        .sort((a, b) => a - b)
                        .map((z) => ({ value: String(z), label: `${Math.round(z * 100)}%` }))}
                />
                <SwitchRow
                    label="Windows notifications"
                    description="What you’re told about is set under Notifications."
                    checked={settings.nativeNotifications}
                    onChange={toggle("nativeNotifications")}
                />
            </SettingsGroup>
            <SettingsGroup title="Updates">
                <SettingRow
                    label={`Version ${version}`}
                    description={
                        update.status === "downloading" && update.percent !== undefined
                            ? `${UPDATE_TEXT.downloading} ${Math.round(update.percent)}%`
                            : update.message && update.status === "error"
                              ? `${UPDATE_TEXT.error} ${update.message}`
                              : UPDATE_TEXT[update.status]
                    }
                >
                    {update.version && <Badge variant="secondary">New: {update.version}</Badge>}
                    {update.status === "ready" ? (
                        <Button size="sm" onClick={() => void desktop()?.installUpdate?.()}>
                            <Download data-icon="inline-start" />
                            Restart and install
                        </Button>
                    ) : (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || update.status === "unsupported"}
                            onClick={() => void desktop()?.checkForUpdates?.()}
                        >
                            {busy ? <Spinner data-icon="inline-start" /> : <RefreshCw data-icon="inline-start" />}
                            Check for updates
                        </Button>
                    )}
                </SettingRow>
            </SettingsGroup>
            <SettingsGroup title="Keyboard">
                {SHORTCUTS.map(([keys, label]) => (
                    <div key={keys} className="flex items-center justify-between px-4 py-2 text-sm">
                        {label}
                        <Kbd>{keys}</Kbd>
                    </div>
                ))}
            </SettingsGroup>
        </SettingsSection>
    );
}
