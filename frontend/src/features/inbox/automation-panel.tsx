"use client";

import { Pause, Play, Repeat2, Square } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/common/option-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
    useAutomationSettings,
    useEnroll,
    useEnrollmentAction,
    useSequences,
    useThreadAutomation,
} from "@/hooks/use-automation";
import { errorMessage } from "@/lib/api";
import { STOP_REASONS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ScheduledItem } from "../followups/scheduled-item";

export function StepDots({ done, total, paused }: { done: number; total: number; paused?: boolean }) {
    return (
        <span className="flex items-center gap-1" role="img" aria-label={`${done} of ${total} follow-ups sent`}>
            {Array.from({ length: total }, (_, i) => (
                <span
                    key={i}
                    className={cn(
                        "h-1.5 w-5 rounded-full",
                        i < done ? "bg-success" : i === done && !paused ? "bg-info" : "bg-switch-background",
                    )}
                />
            ))}
        </span>
    );
}

function StartFollowUps({ threadId }: { threadId: string }) {
    const { data: plans } = useSequences();
    const { data: settings } = useAutomationSettings();
    const active = (plans ?? []).filter((p) => p.active && p.steps.length > 0);
    const [picked, setPicked] = useState<string | null>(null);
    const enroll = useEnroll();
    const planId = picked ?? active.find((p) => p.id === settings?.defaultSequenceId)?.id ?? active[0]?.id;
    if (!planId) return null;

    return (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm">
            <Repeat2 className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Follow up if they don’t reply</span>
            <div className="ml-auto flex items-center gap-1.5">
                <OptionSelect
                    size="sm"
                    label="Follow-up plan"
                    value={planId}
                    onChange={setPicked}
                    options={active.map((p) => ({ value: p.id, label: p.name }))}
                />
                <Button
                    size="sm"
                    disabled={enroll.isPending}
                    onClick={() =>
                        enroll.mutate(
                            { threadId, sequenceId: planId },
                            {
                                onSuccess: () => toast.success("Follow-ups scheduled"),
                                onError: (e) => toast.error(errorMessage(e)),
                            },
                        )
                    }
                >
                    {enroll.isPending && <Spinner data-icon="inline-start" />}
                    Start
                </Button>
            </div>
        </div>
    );
}

export function AutomationPanel({ threadId, canStart }: { threadId: string; canStart: boolean }) {
    const { data } = useThreadAutomation(threadId);
    const action = useEnrollmentAction();
    if (!data) return null;
    const { enrollment, scheduled } = data;
    const running = enrollment && (enrollment.status === "active" || enrollment.status === "paused");
    const ended = !running && enrollment;
    if (!running && !canStart && scheduled.length === 0 && !ended) return null;

    const run = (a: "stop" | "pause" | "resume", done: string) =>
        enrollment &&
        action.mutate(
            { id: enrollment.id, action: a },
            { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) },
        );

    return (
        <section aria-label="Follow-ups" className="space-y-2">
            {running && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-lg border bg-card px-3 py-1.5 text-sm">
                    <Repeat2 className="size-4 text-info" aria-hidden />
                    <span className="font-medium">{enrollment.sequence?.name ?? "Follow-ups"}</span>
                    <StepDots
                        done={enrollment.currentStep}
                        total={enrollment.totalSteps}
                        paused={enrollment.status === "paused"}
                    />
                    <span className="text-xs text-muted-foreground">
                        {enrollment.currentStep} of {enrollment.totalSteps} sent
                    </span>
                    {enrollment.status === "paused" && <Badge variant="secondary">Paused</Badge>}
                    <div className="ml-auto flex">
                        {enrollment.status === "active" ? (
                            <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => run("pause", "Follow-ups paused")}
                                disabled={action.isPending}
                            >
                                <Pause data-icon="inline-start" />
                                Pause
                            </Button>
                        ) : (
                            <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => run("resume", "Follow-ups resumed")}
                                disabled={action.isPending}
                            >
                                <Play data-icon="inline-start" />
                                Resume
                            </Button>
                        )}
                        <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => run("stop", "Follow-ups stopped")}
                            disabled={action.isPending}
                        >
                            <Square data-icon="inline-start" />
                            Stop
                        </Button>
                    </div>
                </div>
            )}
            {scheduled.map((s) => (
                <ScheduledItem key={s.id} item={s} showThread={false} />
            ))}
            {ended && (
                <p className="px-1 text-xs text-muted-foreground">
                    {enrollment.status === "completed"
                        ? "Every follow-up in the plan was sent."
                        : enrollment.stopReason
                          ? `Follow-ups stopped because ${STOP_REASONS[enrollment.stopReason]}.`
                          : ""}
                </p>
            )}
            {!running && canStart && <StartFollowUps threadId={threadId} />}
        </section>
    );
}
