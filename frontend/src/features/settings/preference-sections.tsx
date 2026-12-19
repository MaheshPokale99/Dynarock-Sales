"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePreferences, useUpdatePreferences } from "@/hooks/use-preferences";
import type { Preferences } from "@/lib/api";
import { hourLabel } from "@/lib/datetime";
import { formatFull } from "@/lib/format";
import { SelectRow, SettingRow, SettingsGroup, SettingsSection, SwitchRow } from "./setting-row";

const ZONES = [
    "Asia/Kolkata",
    "Asia/Dubai",
    "Asia/Kathmandu",
    "Asia/Dhaka",
    "Asia/Singapore",
    "Europe/London",
    "America/New_York",
    "UTC",
];
const never = () => () => undefined;

export function AppearanceSection() {
    const p = usePreferences();
    const { mutate: save } = useUpdatePreferences();
    const { theme, setTheme } = useTheme();
    const mounted = useSyncExternalStore(
        never,
        () => true,
        () => false,
    );
    const zones = p.timeZone !== "auto" && !ZONES.includes(p.timeZone) ? [p.timeZone, ...ZONES] : ZONES;

    return (
        <SettingsSection title="Appearance" description="Changes apply straight away and follow you to every device.">
            <SettingsGroup title="Theme and size">
                <SettingRow label="Theme" description="Saved on this device only.">
                    <ToggleGroup
                        value={[mounted ? (theme ?? "system") : "system"]}
                        onValueChange={(v) => v[0] && setTheme(v[0] as string)}
                        variant="outline"
                        size="sm"
                        aria-label="Theme"
                    >
                        <ToggleGroupItem value="light">
                            <Sun aria-hidden />
                            Light
                        </ToggleGroupItem>
                        <ToggleGroupItem value="dark">
                            <Moon aria-hidden />
                            Dark
                        </ToggleGroupItem>
                        <ToggleGroupItem value="system">
                            <Monitor aria-hidden />
                            System
                        </ToggleGroupItem>
                    </ToggleGroup>
                </SettingRow>
                <SelectRow
                    label="Density"
                    description="How tightly lists and tables are packed."
                    value={p.density}
                    onChange={(density) => save({ density })}
                    options={[
                        { value: "comfortable", label: "Comfortable" },
                        { value: "compact", label: "Compact" },
                    ]}
                />
                <SelectRow
                    label="Text size"
                    value={p.textSize}
                    onChange={(textSize) => save({ textSize })}
                    options={[
                        { value: "small", label: "Small" },
                        { value: "default", label: "Standard" },
                        { value: "large", label: "Large" },
                    ]}
                />
            </SettingsGroup>
            <SettingsGroup title="Layout">
                <SelectRow
                    label="Reading pane"
                    description="Where a conversation opens in the inbox."
                    value={p.readingPane}
                    onChange={(readingPane) => save({ readingPane })}
                    options={[
                        { value: "right", label: "Right of the list" },
                        { value: "bottom", label: "Below the list" },
                        { value: "off", label: "Off, open full width" },
                    ]}
                />
                <SwitchRow
                    label="Show contact details beside a conversation"
                    checked={p.contactPanel}
                    onChange={(contactPanel) => save({ contactPanel })}
                />
                <SelectRow
                    label="Start page"
                    description="What opens after you sign in."
                    value={p.landingPage}
                    onChange={(landingPage) => save({ landingPage })}
                    options={[
                        { value: "/inbox", label: "Inbox" },
                        { value: "/dashboard", label: "Dashboard" },
                        { value: "/pipeline", label: "Pipeline" },
                        { value: "/contacts", label: "Contacts" },
                        { value: "/follow-ups", label: "Follow-ups" },
                        { value: "/approvals", label: "Approvals" },
                    ]}
                />
            </SettingsGroup>
            <SettingsGroup title="Date and time" description={`Looks like: ${formatFull(new Date())}`}>
                <SelectRow
                    label="Date format"
                    value={p.dateFormat}
                    onChange={(dateFormat) => save({ dateFormat })}
                    options={[
                        { value: "dmy", label: "19 Dec 2026" },
                        { value: "mdy", label: "Dec 19, 2026" },
                        { value: "ymd", label: "2026-12-19" },
                    ]}
                />
                <SelectRow
                    label="Time format"
                    value={p.timeFormat}
                    onChange={(timeFormat) => save({ timeFormat })}
                    options={[
                        { value: "12h", label: "12-hour (2:30 pm)" },
                        { value: "24h", label: "24-hour (14:30)" },
                    ]}
                />
                <SelectRow
                    label="Time zone"
                    description="Used to show dates and for quiet hours."
                    value={p.timeZone}
                    onChange={(timeZone) => save({ timeZone })}
                    options={[
                        { value: "auto", label: "Same as this device" },
                        ...zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") })),
                    ]}
                />
            </SettingsGroup>
        </SettingsSection>
    );
}

const num = <T extends number>(v: string) => Number(v) as T;

export function EmailPreferencesSection() {
    const p = usePreferences();
    const { mutate: save } = useUpdatePreferences();

    return (
        <SettingsSection
            title="Reading and writing"
            description="Your own defaults. Every one can be changed per email."
        >
            <SettingsGroup title="Writing">
                <SelectRow
                    label="Layout for new emails"
                    description="Replies always start as Simple so a conversation reads naturally."
                    value={p.emailFormat}
                    onChange={(emailFormat) => save({ emailFormat })}
                    options={[
                        { value: "workspace", label: "Company default" },
                        { value: "simple", label: "Simple" },
                        { value: "branded", label: "Branded" },
                    ]}
                />
                <SelectRow
                    label="Follow-up for new emails"
                    description="Starts the default follow-up plan unless you turn it off while writing."
                    value={p.followUpDefault}
                    onChange={(followUpDefault) => save({ followUpDefault })}
                    options={[
                        { value: "on", label: "Follow up automatically" },
                        { value: "off", label: "Don’t follow up" },
                    ]}
                />
                <SelectRow
                    label="Main reply button"
                    description="Used when a conversation has several people."
                    value={p.replyBehaviour}
                    onChange={(replyBehaviour) => save({ replyBehaviour })}
                    options={[
                        { value: "reply", label: "Reply" },
                        { value: "reply_all", label: "Reply all" },
                    ]}
                />
                <SelectRow
                    label="Suggested time for Send later and snooze"
                    value={String(p.scheduleHour)}
                    onChange={(v) => save({ scheduleHour: Number(v) })}
                    options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: hourLabel(h) }))}
                />
                <SelectRow
                    label="Preview opens as"
                    value={p.previewDevice}
                    onChange={(previewDevice) => save({ previewDevice })}
                    options={[
                        { value: "desktop", label: "Desktop" },
                        { value: "mobile", label: "Mobile" },
                    ]}
                />
            </SettingsGroup>
            <SettingsGroup title="Before an email leaves">
                <SelectRow
                    label="Undo send"
                    description="The server holds the email for this long, so Undo really stops it."
                    value={String(p.undoSeconds)}
                    onChange={(v) => save({ undoSeconds: num<Preferences["undoSeconds"]>(v) })}
                    options={[
                        { value: "0", label: "Off, send immediately" },
                        { value: "5", label: "5 seconds" },
                        { value: "10", label: "10 seconds" },
                        { value: "20", label: "20 seconds" },
                        { value: "30", label: "30 seconds" },
                    ]}
                />
                <SwitchRow
                    label="Ask before sending"
                    description="Shows recipients and subject once more."
                    checked={p.confirmSend}
                    onChange={(confirmSend) => save({ confirmSend })}
                />
                <SwitchRow
                    label="Warn when the subject is empty"
                    checked={p.remindSubject}
                    onChange={(remindSubject) => save({ remindSubject })}
                />
                <SwitchRow
                    label="Warn when I mention an attachment but haven’t added one"
                    checked={p.remindAttachment}
                    onChange={(remindAttachment) => save({ remindAttachment })}
                />
            </SettingsGroup>
            <SettingsGroup title="Reading">
                <SelectRow
                    label="Mark as read"
                    value={String(p.markReadDelay)}
                    onChange={(v) => save({ markReadDelay: num<Preferences["markReadDelay"]>(v) })}
                    options={[
                        { value: "0", label: "As soon as I open it" },
                        { value: "2", label: "After 2 seconds" },
                        { value: "5", label: "After 5 seconds" },
                        { value: "-1", label: "Only when I choose to" },
                    ]}
                />
                <SelectRow
                    label="Order of messages"
                    value={p.messageOrder}
                    onChange={(messageOrder) => save({ messageOrder })}
                    options={[
                        { value: "oldest", label: "Oldest at the top" },
                        { value: "newest", label: "Newest at the top" },
                    ]}
                />
                <SelectRow
                    label="Pictures in emails"
                    description="Loading pictures can tell the sender that you opened the email."
                    value={p.remoteImages}
                    onChange={(remoteImages) => save({ remoteImages })}
                    options={[
                        { value: "always", label: "Always show" },
                        { value: "ask", label: "Ask first" },
                    ]}
                />
            </SettingsGroup>
        </SettingsSection>
    );
}
