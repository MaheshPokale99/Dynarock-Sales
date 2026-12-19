"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ErrorState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAiStatus } from "@/hooks/use-ai";
import { useUpdateWorkspace, useWorkspace } from "@/hooks/use-workspace";
import { errorMessage, type Workspace, type WorkspacePatch } from "@/lib/api";
import { options, TONE_LABELS } from "@/lib/labels";
import { SelectRow, SettingRow, SettingsGroup, SettingsSection, SwitchRow } from "./setting-row";

function WithWorkspace({ children }: { children: (workspace: Workspace) => React.ReactNode }) {
    const workspace = useWorkspace();
    if (workspace.isError)
        return <ErrorState message={errorMessage(workspace.error)} onRetry={() => void workspace.refetch()} />;
    if (workspace.isPending) return <Skeleton className="h-60 rounded-lg" />;
    return children(workspace.data);
}

function useSave() {
    const update = useUpdateWorkspace();
    return {
        pending: update.isPending,
        save: (patch: WorkspacePatch, done = "Saved") =>
            update.mutate(patch, {
                onSuccess: () => toast.success(done),
                onError: (e) => toast.error(errorMessage(e)),
            }),
    };
}

export function AiSection() {
    const { data: ai } = useAiStatus();
    return (
        <SettingsSection
            title="AI assistant"
            description={
                ai && !ai.enabled
                    ? "AI is off because the server has no Gemini key. These settings apply once it is added."
                    : "How the AI writes for the whole team. It only uses facts from Knowledge."
            }
        >
            <WithWorkspace>{(w) => <AiForm key={w.updatedAt} workspace={w} />}</WithWorkspace>
        </SettingsSection>
    );
}

function AiForm({ workspace }: { workspace: Workspace }) {
    const { save, pending } = useSave();
    const [instructions, setInstructions] = useState(workspace.ai.instructions);
    return (
        <>
            <SettingsGroup>
                <SwitchRow
                    label="Draft a reply when a client writes"
                    description="Drafts wait in Approvals. Nothing is sent until someone approves it."
                    checked={workspace.ai.suggestReplies}
                    onChange={(suggestReplies) => save({ ai: { suggestReplies } })}
                    disabled={pending}
                />
                <SelectRow
                    label="Usual tone"
                    value={workspace.ai.defaultTone}
                    options={options(TONE_LABELS)}
                    onChange={(defaultTone) => save({ ai: { defaultTone } })}
                    disabled={pending}
                />
            </SettingsGroup>
            <SettingsGroup
                title="House rules for the AI"
                footer={
                    <Button
                        size="sm"
                        disabled={pending || instructions.trim() === workspace.ai.instructions}
                        onClick={() => save({ ai: { instructions: instructions.trim() } }, "Rules saved")}
                    >
                        {pending && <Spinner data-icon="inline-start" />}
                        Save rules
                    </Button>
                }
            >
                <Field className="p-4">
                    <FieldLabel htmlFor="ai-rules" className="sr-only">
                        House rules
                    </FieldLabel>
                    <Textarea
                        id="ai-rules"
                        rows={5}
                        maxLength={2000}
                        value={instructions}
                        onChange={(e) => setInstructions(e.target.value)}
                        placeholder={
                            "Address principals as “Respected Sir/Madam”.\nNever promise a go-live date.\nOffer a demo instead of quoting prices."
                        }
                    />
                    <FieldDescription>Followed in every draft, rewrite and automatic follow-up.</FieldDescription>
                </Field>
            </SettingsGroup>
        </>
    );
}

const LIMITS = [
    {
        key: "userDailySends",
        label: "Emails per person per day",
        hint: "Counts new emails and replies, not automatic follow-ups.",
        max: 2000,
    },
    {
        key: "mailboxDailySends",
        label: "Emails from the mailbox per day",
        hint: "Google Workspace allows about 2,000 a day. Staying lower protects deliverability.",
        max: 2000,
    },
    { key: "aiDailyCalls", label: "AI requests per day", hint: "Protects your Gemini bill.", max: 20_000 },
] as const;

export function LimitsSection() {
    return (
        <SettingsSection title="Sending limits" description="Safety limits for the whole team. They reset at midnight.">
            <WithWorkspace>{(w) => <LimitsForm key={w.updatedAt} workspace={w} />}</WithWorkspace>
        </SettingsSection>
    );
}

function LimitsForm({ workspace }: { workspace: Workspace }) {
    const { save, pending } = useSave();
    const [limits, setLimits] = useState({
        userDailySends: String(workspace.limits.userDailySends),
        mailboxDailySends: String(workspace.limits.mailboxDailySends),
        aiDailyCalls: String(workspace.limits.aiDailyCalls),
    });
    const [staleDays, setStaleDays] = useState(String(workspace.sales.staleDays));
    const bad = (v: string, max: number) => !/^\d+$/.test(v) || Number(v) < 1 || Number(v) > max;
    const invalid = LIMITS.some((l) => bad(limits[l.key], l.max)) || bad(staleDays, 180);

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                save(
                    {
                        limits: {
                            userDailySends: Number(limits.userDailySends),
                            mailboxDailySends: Number(limits.mailboxDailySends),
                            aiDailyCalls: Number(limits.aiDailyCalls),
                        },
                        sales: { staleDays: Number(staleDays) },
                    },
                    "Limits saved",
                );
            }}
        >
            <SettingsGroup
                footer={
                    <Button type="submit" size="sm" disabled={invalid || pending}>
                        {pending && <Spinner data-icon="inline-start" />}
                        Save limits
                    </Button>
                }
            >
                {LIMITS.map((l) => (
                    <SettingRow key={l.key} label={l.label} description={l.hint} htmlFor={`limit-${l.key}`}>
                        <Input
                            id={`limit-${l.key}`}
                            type="number"
                            min={1}
                            max={l.max}
                            className="w-28"
                            value={limits[l.key]}
                            aria-invalid={bad(limits[l.key], l.max)}
                            onChange={(e) => setLimits((v) => ({ ...v, [l.key]: e.target.value }))}
                        />
                    </SettingRow>
                ))}
                <SettingRow
                    label="Days before a deal counts as quiet"
                    description="Quiet contacts are flagged in the pipeline and contact list."
                    htmlFor="stale-days"
                >
                    <Input
                        id="stale-days"
                        type="number"
                        min={1}
                        max={180}
                        className="w-28"
                        value={staleDays}
                        aria-invalid={bad(staleDays, 180)}
                        onChange={(e) => setStaleDays(e.target.value)}
                    />
                </SettingRow>
            </SettingsGroup>
        </form>
    );
}
