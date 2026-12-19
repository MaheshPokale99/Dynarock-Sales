"use client";

import { Bell, BellOff, Play } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/common/option-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePreferences, useUpdatePreferences } from "@/hooks/use-preferences";
import { hourLabel } from "@/lib/datetime";
import {
    disableNotifications,
    enableNotifications,
    notificationState,
    playSound,
    showSystemNotification,
    useNotificationsEnabled,
    type NotificationSound,
} from "@/lib/mail-notifications";
import { SettingRow, SettingsGroup, SettingsSection, SwitchRow } from "./setting-row";

const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: hourLabel(h) }));
const never = () => () => undefined;

const STATES = {
    desktop: {
        label: "Windows notifications",
        ok: true,
        hint: "Shown by the Dynarock app, even when its window is closed to the tray.",
    },
    granted: { label: "Allowed", ok: true, hint: "Shown by this browser while Dynarock Sales is open in a tab." },
    default: { label: "Not asked yet", ok: false, hint: "Your browser will ask for permission when you turn this on." },
    denied: {
        label: "Blocked by the browser",
        ok: false,
        hint: "Allow notifications for this site in the browser’s address bar, then come back here.",
    },
    unsupported: {
        label: "Not supported here",
        ok: false,
        hint: "This browser can’t show notifications. Sounds still work.",
    },
} as const;

export function NotificationsSection() {
    const p = usePreferences();
    const { mutate: save } = useUpdatePreferences();
    const enabled = useNotificationsEnabled();
    const [, refresh] = useState(0);
    const state = useSyncExternalStore(never, notificationState, () => "default" as const);
    const status = STATES[state];

    const turnOn = async () => {
        const result = await enableNotifications();
        refresh((n) => n + 1);
        if (result === "denied") toast.warning("Sounds are on, but the browser blocks pop-up notifications");
        else toast.success("Notifications are on for this device");
    };

    const test = async () => {
        void playSound(p.notifySound);
        const shown = await showSystemNotification({
            title: "Test notification",
            body: "New mail will look like this.",
            url: "/inbox",
        });
        if (!shown) toast.info("Only the sound was played", { description: status.hint });
    };

    return (
        <SettingsSection
            title="Notifications"
            description="Turned on per device. What you’re told about is the same everywhere."
        >
            <SettingsGroup>
                <SettingRow
                    label="On this device"
                    description={
                        <span className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={status.ok ? "secondary" : "outline"}>{status.label}</Badge>
                            {status.hint}
                        </span>
                    }
                >
                    {enabled && (
                        <Button variant="outline" size="sm" onClick={() => void test()}>
                            <Play data-icon="inline-start" />
                            Send a test
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant={enabled ? "outline" : "default"}
                        disabled={!enabled && state === "denied"}
                        onClick={() => (enabled ? disableNotifications() : void turnOn())}
                    >
                        {enabled ? <BellOff data-icon="inline-start" /> : <Bell data-icon="inline-start" />}
                        {enabled ? "Turn off" : "Turn on"}
                    </Button>
                </SettingRow>
            </SettingsGroup>
            <SettingsGroup title="Tell me about">
                <SwitchRow
                    label="New conversations"
                    description="Someone writes to the shared mailbox for the first time."
                    checked={p.notifyNewMail}
                    onChange={(notifyNewMail) => save({ notifyNewMail })}
                />
                <SwitchRow
                    label="Replies"
                    description="A client answers an existing conversation."
                    checked={p.notifyReplies}
                    onChange={(notifyReplies) => save({ notifyReplies })}
                />
                <SwitchRow
                    label="Bounces"
                    description="An email couldn’t be delivered."
                    checked={p.notifyBounces}
                    onChange={(notifyBounces) => save({ notifyBounces })}
                />
                <SwitchRow
                    label="Reminders and follow-ups that need attention"
                    checked={p.notifyFollowUps}
                    onChange={(notifyFollowUps) => save({ notifyFollowUps })}
                />
                <SwitchRow
                    label="AI replies waiting for approval"
                    checked={p.notifyApprovals}
                    onChange={(notifyApprovals) => save({ notifyApprovals })}
                />
            </SettingsGroup>
            <SettingsGroup title="How">
                <SettingRow label="Sound" htmlFor="sound">
                    <OptionSelect
                        id="sound"
                        className="w-36"
                        value={p.notifySound}
                        onChange={(notifySound: NotificationSound) => {
                            save({ notifySound });
                            void playSound(notifySound);
                        }}
                        options={[
                            { value: "chime", label: "Chime" },
                            { value: "ping", label: "Ping" },
                            { value: "soft", label: "Soft" },
                            { value: "none", label: "No sound" },
                        ]}
                    />
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void playSound(p.notifySound)}
                        disabled={p.notifySound === "none"}
                    >
                        <Play data-icon="inline-start" />
                        Play
                    </Button>
                </SettingRow>
                <SwitchRow
                    label="Show sender and subject"
                    description="Turn off if others can see your screen."
                    checked={p.notifyPreview}
                    onChange={(notifyPreview) => save({ notifyPreview })}
                />
                <SwitchRow
                    label="Quiet hours"
                    description="No pop-ups or sounds. Mail still arrives."
                    checked={p.quietHours.enabled}
                    onChange={(on) => save({ quietHours: { ...p.quietHours, enabled: on } })}
                />
                {p.quietHours.enabled && (
                    <SettingRow label="Quiet between">
                        <OptionSelect
                            label="Quiet hours start"
                            className="w-32"
                            value={String(p.quietHours.from)}
                            options={HOURS}
                            onChange={(v) => save({ quietHours: { ...p.quietHours, from: Number(v) } })}
                        />
                        <span className="text-sm text-muted-foreground">and</span>
                        <OptionSelect
                            label="Quiet hours end"
                            className="w-32"
                            value={String(p.quietHours.to)}
                            options={HOURS}
                            onChange={(v) => save({ quietHours: { ...p.quietHours, to: Number(v) } })}
                        />
                    </SettingRow>
                )}
            </SettingsGroup>
        </SettingsSection>
    );
}
