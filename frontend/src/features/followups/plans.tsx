"use client";

import { ArrowDown, ArrowUp, CalendarClock, Copy, Pencil, Plus, Star, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { FlatCard } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { EmptyState, ErrorState } from "@/components/common/page-header";
import { Tip } from "@/components/common/tip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent, CardHeader } from "@/components/ui/card";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useMe } from "@/hooks/use-auth";
import {
    useAutomationSettings,
    useDeleteSequence,
    useSaveSequence,
    useSequences,
    useUpdateAutomationSettings,
} from "@/hooks/use-automation";
import { errorMessage, type Sequence, type SequenceInput, type SequenceStep } from "@/lib/api";

interface EditableStep extends SequenceStep {
    key: number;
    mode: "ai" | "fixed";
}

let nextKey = 0;
const editable = (s: SequenceStep): EditableStep => ({ ...s, key: nextKey++, mode: s.fixedText ? "fixed" : "ai" });
const newStep = (delayDays: number) =>
    editable({ delayDays, instruction: "A short, friendly follow-up.", fixedText: "" });

const dayOfEachStep = (steps: SequenceStep[]) =>
    steps.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + s.delayDays], []);

function Track({ steps }: { steps: SequenceStep[] }) {
    const days = dayOfEachStep(steps);
    return (
        <ol className="flex flex-wrap items-stretch gap-y-2 text-xs" aria-label="Timeline">
            <li className="flex items-center">
                <Badge className="h-6 rounded-md">First email</Badge>
            </li>
            {steps.map((s, i) => (
                <li key={i} className="flex items-center">
                    <span className="h-px w-5 bg-border" aria-hidden />
                    <Tip label={s.fixedText || s.instruction}>
                        <Badge variant="outline" className="h-6 rounded-md bg-background" tabIndex={0}>
                            Day {days[i]}
                            <span className="font-normal text-muted-foreground">
                                {s.fixedText ? "fixed text" : "AI writes"}
                            </span>
                        </Badge>
                    </Tip>
                </li>
            ))}
            <li className="flex items-center">
                <span className="h-px w-5 bg-border" aria-hidden />
                <span className="text-muted-foreground">stops on reply</span>
            </li>
        </ol>
    );
}

function PlanDialog({ plan, copy, onClose }: { plan: Sequence | null; copy: boolean; onClose: () => void }) {
    const save = useSaveSequence();
    const [name, setName] = useState(plan ? (copy ? `${plan.name} (copy)` : plan.name) : "");
    const [description, setDescription] = useState(plan?.description ?? "");
    const [active, setActive] = useState(plan?.active ?? true);
    const [steps, setSteps] = useState<EditableStep[]>(() => plan?.steps.map(editable) ?? [newStep(3)]);
    const setStep = (key: number, patch: Partial<EditableStep>) =>
        setSteps((list) => list.map((s) => (s.key === key ? { ...s, ...patch } : s)));
    const clean: SequenceStep[] = steps.map(({ delayDays, instruction, fixedText, mode }) => ({
        delayDays,
        instruction: instruction.trim(),
        fixedText: mode === "fixed" ? fixedText.trim() : "",
    }));
    const days = dayOfEachStep(clean);
    const incomplete = steps.some((s) => (s.mode === "fixed" ? !s.fixedText.trim() : !s.instruction.trim()));
    const swap = (i: number, j: number) =>
        setSteps((list) => {
            const next = [...list];
            [next[i], next[j]] = [next[j]!, next[i]!];
            return next;
        });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const body: SequenceInput & { id?: string } = {
            id: copy ? undefined : plan?.id,
            name: name.trim(),
            description: description.trim(),
            active,
            steps: clean,
        };
        save.mutate(body, {
            onSuccess: () => {
                toast.success("Plan saved");
                onClose();
            },
        });
    };

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={submit} noValidate className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>{plan && !copy ? "Edit plan" : "New plan"}</DialogTitle>
                        <DialogDescription>
                            Each step waits for a reply first. If one comes, the rest never go out.
                        </DialogDescription>
                    </DialogHeader>
                    {save.isError && (
                        <Alert variant="destructive">
                            <AlertDescription>{errorMessage(save.error)}</AlertDescription>
                        </Alert>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field>
                            <FieldLabel htmlFor="p-name">Name</FieldLabel>
                            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="p-desc">Use it for</FieldLabel>
                            <Input
                                id="p-desc"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="First contact with a new college"
                            />
                        </Field>
                    </div>
                    <ol className="space-y-2.5">
                        {steps.map((s, i) => (
                            <li key={s.key}>
                                <FlatCard className="bg-transparent">
                                    <CardHeader className="flex flex-wrap items-center gap-2 rounded-none border-b bg-muted/40 py-1 pr-1 pl-3 [.border-b]:pb-1">
                                        <span className="font-medium">Follow-up {i + 1}</span>
                                        <Label className="gap-1.5 font-normal text-muted-foreground">
                                            after
                                            <Input
                                                type="number"
                                                min={1}
                                                max={60}
                                                className="h-7 w-16"
                                                value={s.delayDays}
                                                aria-label={`Days before follow-up ${i + 1}`}
                                                onChange={(e) =>
                                                    setStep(s.key, {
                                                        delayDays: Math.min(
                                                            60,
                                                            Math.max(1, Number(e.target.value) || 1),
                                                        ),
                                                    })
                                                }
                                            />
                                            days (day {days[i]})
                                        </Label>
                                        <div className="ml-auto flex">
                                            <IconButton
                                                label="Move up"
                                                disabled={i === 0}
                                                onClick={() => swap(i, i - 1)}
                                            >
                                                <ArrowUp aria-hidden />
                                            </IconButton>
                                            <IconButton
                                                label="Move down"
                                                disabled={i === steps.length - 1}
                                                onClick={() => swap(i, i + 1)}
                                            >
                                                <ArrowDown aria-hidden />
                                            </IconButton>
                                            <IconButton
                                                label="Remove"
                                                disabled={steps.length === 1}
                                                onClick={() => setSteps((l) => l.filter((x) => x.key !== s.key))}
                                            >
                                                <X aria-hidden />
                                            </IconButton>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-2 p-3">
                                        <ToggleGroup
                                            value={[s.mode]}
                                            onValueChange={(v) =>
                                                v[0] && setStep(s.key, { mode: v[0] as EditableStep["mode"] })
                                            }
                                            variant="outline"
                                            size="sm"
                                            aria-label="Who writes it"
                                        >
                                            <ToggleGroupItem value="ai">AI writes it</ToggleGroupItem>
                                            <ToggleGroupItem value="fixed">Same text every time</ToggleGroupItem>
                                        </ToggleGroup>
                                        {s.mode === "ai" ? (
                                            <Textarea
                                                rows={2}
                                                aria-label="What the AI should write"
                                                placeholder="Mention attendance and exams, and ask for a 20-minute demo"
                                                value={s.instruction}
                                                onChange={(e) => setStep(s.key, { instruction: e.target.value })}
                                            />
                                        ) : (
                                            <Textarea
                                                rows={4}
                                                aria-label="Email text"
                                                placeholder="Hi {{contact.firstName}}, did you get a chance to read my last email?"
                                                value={s.fixedText}
                                                onChange={(e) => setStep(s.key, { fixedText: e.target.value })}
                                            />
                                        )}
                                    </CardContent>
                                </FlatCard>
                            </li>
                        ))}
                    </ol>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={steps.length >= 10}
                            onClick={() => setSteps((l) => [...l, newStep(7)])}
                        >
                            <Plus data-icon="inline-start" />
                            Add a follow-up
                        </Button>
                        <Field orientation="horizontal" className="w-auto">
                            <Switch id="p-active" checked={active} onCheckedChange={setActive} />
                            <FieldLabel htmlFor="p-active">People can choose this plan</FieldLabel>
                        </Field>
                    </div>
                    {plan && !copy && (
                        <FieldDescription>
                            Follow-ups that are already scheduled keep their text and time. Later steps use the new
                            plan.
                        </FieldDescription>
                    )}
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                        <Button type="submit" disabled={save.isPending || !name.trim() || incomplete}>
                            {save.isPending && <Spinner data-icon="inline-start" />}
                            Save plan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function Plans() {
    const { data: me } = useMe();
    const isAdmin = me?.role === "admin";
    const plans = useSequences();
    const { data: settings } = useAutomationSettings();
    const updateSettings = useUpdateAutomationSettings();
    const remove = useDeleteSequence();
    const [editing, setEditing] = useState<{ plan: Sequence | null; copy: boolean } | null>(null);

    if (plans.isError) return <ErrorState message={errorMessage(plans.error)} onRetry={() => void plans.refetch()} />;
    if (plans.isPending) return <Skeleton className="h-48 rounded-lg" />;

    return (
        <div className="space-y-3">
            {isAdmin && (
                <div className="flex justify-end">
                    <Button size="sm" onClick={() => setEditing({ plan: null, copy: false })}>
                        <Plus data-icon="inline-start" />
                        New plan
                    </Button>
                </div>
            )}
            {plans.data.length === 0 ? (
                <EmptyState
                    icon={CalendarClock}
                    title="No plans yet"
                    description={isAdmin ? "Create one to follow up automatically." : "Ask an admin to create one."}
                />
            ) : (
                plans.data.map((p) => {
                    const isDefault = settings?.defaultSequenceId === p.id;
                    return (
                        <FlatCard key={p.id} className="gap-2.5 p-4">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="font-medium">{p.name}</h3>
                                {isDefault && <Badge variant="secondary">Default</Badge>}
                                {!p.active && <Badge variant="outline">Off</Badge>}
                                {p.description && (
                                    <span className="text-sm text-muted-foreground">{p.description}</span>
                                )}
                                {isAdmin && (
                                    <div className="ml-auto flex items-center">
                                        {!isDefault && p.active && (
                                            <IconButton
                                                label="Make default"
                                                onClick={() =>
                                                    updateSettings.mutate(
                                                        { defaultSequenceId: p.id },
                                                        {
                                                            onSuccess: () =>
                                                                toast.success(`${p.name} is now the default`),
                                                            onError: (e) => toast.error(errorMessage(e)),
                                                        },
                                                    )
                                                }
                                            >
                                                <Star aria-hidden />
                                            </IconButton>
                                        )}
                                        <IconButton label="Edit" onClick={() => setEditing({ plan: p, copy: false })}>
                                            <Pencil aria-hidden />
                                        </IconButton>
                                        <IconButton
                                            label="Duplicate"
                                            onClick={() => setEditing({ plan: p, copy: true })}
                                        >
                                            <Copy aria-hidden />
                                        </IconButton>
                                        <ConfirmDelete
                                            name={p.name}
                                            what="plan"
                                            description="Conversations already using it must be stopped first. This can’t be undone."
                                            onConfirm={() =>
                                                remove.mutate(p.id, {
                                                    onSuccess: () => toast.success("Plan deleted"),
                                                    onError: (e) => toast.error(errorMessage(e)),
                                                })
                                            }
                                        />
                                    </div>
                                )}
                            </div>
                            <Track steps={p.steps} />
                        </FlatCard>
                    );
                })
            )}
            {editing && (
                <PlanDialog
                    key={`${editing.plan?.id ?? "new"}-${editing.copy}`}
                    plan={editing.plan}
                    copy={editing.copy}
                    onClose={() => setEditing(null)}
                />
            )}
        </div>
    );
}
