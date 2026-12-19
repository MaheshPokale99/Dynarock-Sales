"use client";

import { useState } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/common/option-select";
import { ErrorState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAutomationSettings, useSequences, useUpdateAutomationSettings } from "@/hooks/use-automation";
import { errorMessage, type AutomationSettings } from "@/lib/api";
import { hourLabel } from "@/lib/datetime";
import { SelectRow, SettingRow, SettingsGroup, SettingsSection, SwitchRow } from "../settings/setting-row";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 25 }, (_, h) => ({ value: String(h), label: h === 24 ? "Midnight" : hourLabel(h) }));
const NONE = "none";

export function AutomationSection() {
    const settings = useAutomationSettings();
    return (
        <SettingsSection
            title="Follow-up automation"
            description="Applies to automatic follow-ups. Emails people send themselves always go out right away."
        >
            {settings.isError ? (
                <ErrorState message={errorMessage(settings.error)} onRetry={() => void settings.refetch()} />
            ) : settings.isPending ? (
                <Skeleton className="h-72 rounded-lg" />
            ) : (
                <AutomationForm key={JSON.stringify(settings.data)} initial={settings.data} />
            )}
        </SettingsSection>
    );
}

function AutomationForm({ initial }: { initial: AutomationSettings }) {
    const update = useUpdateAutomationSettings();
    const { data: plans } = useSequences();
    const [cap, setCap] = useState(String(initial.dailySendCap));
    const [days, setDays] = useState(initial.sendWindow.days.map(String));
    const [start, setStart] = useState(String(initial.sendWindow.startHour));
    const [end, setEnd] = useState(String(initial.sendWindow.endHour));
    const badHours = Number(start) >= Number(end);
    const badCap = !/^\d+$/.test(cap) || Number(cap) < 1 || Number(cap) > 2000;

    const save = (body: Partial<AutomationSettings>, done: string) =>
        update.mutate(body, { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) });

    return (
        <>
            <SettingsGroup>
                <SwitchRow
                    label="Send follow-ups automatically"
                    description="Turn off to hold everything. Plans carry on from where they were when you turn it back on."
                    checked={!initial.automationPaused}
                    disabled={update.isPending}
                    onChange={(on) =>
                        save(
                            { automationPaused: !on },
                            on ? "Automatic follow-ups are on" : "Automatic follow-ups are paused",
                        )
                    }
                />
                <SelectRow
                    label="Default plan"
                    description="Chosen for new emails unless someone picks another."
                    value={initial.defaultSequenceId ?? NONE}
                    disabled={update.isPending}
                    onChange={(id) => save({ defaultSequenceId: id === NONE ? null : id }, "Default plan updated")}
                    options={[
                        { value: NONE, label: "No default plan" },
                        ...(plans ?? [])
                            .filter((p) => p.active || p.id === initial.defaultSequenceId)
                            .map((p) => ({ value: p.id, label: p.name })),
                    ]}
                />
            </SettingsGroup>
            <SettingsGroup
                title="When follow-ups may go out"
                description={`Working days and hours in ${initial.sendWindow.timezone.replace(/_/g, " ")} time.`}
                footer={
                    <Button
                        size="sm"
                        disabled={update.isPending || days.length === 0 || badHours || badCap}
                        onClick={() =>
                            save(
                                {
                                    dailySendCap: Number(cap),
                                    sendWindow: {
                                        ...initial.sendWindow,
                                        days: days.map(Number).sort(),
                                        startHour: Number(start),
                                        endHour: Number(end),
                                    },
                                },
                                "Sending window saved",
                            )
                        }
                    >
                        {update.isPending && <Spinner data-icon="inline-start" />}
                        Save
                    </Button>
                }
            >
                <SettingRow label="Days">
                    <ToggleGroup
                        multiple
                        value={days}
                        onValueChange={(v) => setDays(v as string[])}
                        variant="outline"
                        size="sm"
                        className="flex-wrap"
                        aria-label="Working days"
                    >
                        {DAYS.map((d, i) => (
                            <ToggleGroupItem key={d} value={String(i)} aria-label={d}>
                                {d}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                </SettingRow>
                <SettingRow
                    label="Hours"
                    description={
                        badHours ? "The end must be later than the start." : "Follow-ups due outside these hours wait."
                    }
                >
                    <OptionSelect
                        label="From"
                        className="w-32"
                        value={start}
                        onChange={setStart}
                        options={HOURS.slice(0, 24)}
                    />
                    <span className="text-sm text-muted-foreground">to</span>
                    <OptionSelect
                        label="Until"
                        className="w-32"
                        value={end}
                        onChange={setEnd}
                        options={HOURS.slice(1)}
                    />
                </SettingRow>
                <SettingRow
                    label="Most follow-ups per day"
                    description="The rest wait for the next working day."
                    htmlFor="a-cap"
                >
                    <Input
                        id="a-cap"
                        type="number"
                        min={1}
                        max={2000}
                        className="w-28"
                        value={cap}
                        aria-invalid={badCap}
                        onChange={(e) => setCap(e.target.value)}
                    />
                </SettingRow>
            </SettingsGroup>
        </>
    );
}
