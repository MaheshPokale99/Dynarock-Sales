"use client";

import { Sparkles, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FlatCard, FlatCardHeader } from "@/components/common/flat-card";
import { OptionSelect } from "@/components/common/option-select";
import { Tip } from "@/components/common/tip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAiStatus } from "@/hooks/use-ai";
import { useWorkspace } from "@/hooks/use-workspace";
import { api, errorMessage, type RewriteAction, type Tone } from "@/lib/api";
import { options, TONE_LABELS } from "@/lib/labels";
import { plainText } from "@/lib/mail-format";
import { SafeHtml } from "./safe-html";

const REWRITES: { action: RewriteAction; label: string }[] = [
    { action: "grammar", label: "Proofread" },
    { action: "improve", label: "Improve" },
    { action: "shorten", label: "Shorten" },
    { action: "formal", label: "More formal" },
    { action: "friendly", label: "Friendlier" },
    { action: "demo_cta", label: "Add a demo request" },
];

const EXAMPLES = [
    "Introduce attendance, exams and fees to the principal",
    "Follow up on last week’s demo and ask for a decision",
    "Thank them and suggest a 20-minute demo next week",
];

interface AiResult {
    subject?: string;
    html: string;
    warnings: string[];
}

export function AiAssist({
    to,
    threadId,
    getBody,
    onApply,
}: {
    to: string[];
    threadId?: string;
    getBody: () => string;
    onApply: (result: AiResult, how: "replace" | "append") => void;
}) {
    const { data: status } = useAiStatus();
    const { data: workspace } = useWorkspace();
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState<"write" | "rewrite">("write");
    const [instruction, setInstruction] = useState("");
    const [change, setChange] = useState("");
    const [tone, setTone] = useState<Tone | null>(null);
    const [busy, setBusy] = useState(false);
    const [review, setReview] = useState<{ before: string; result: AiResult; retry: () => void } | null>(null);
    const chosenTone = tone ?? workspace?.ai.defaultTone ?? "professional";
    const hasText = open && Boolean(plainText(getBody()));

    if (status && !status.enabled) {
        return (
            <Tip label="AI writing is off. An admin can turn it on by adding a Gemini key to the server.">
                <span tabIndex={0} className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                    <Button type="button" variant="ghost" size="sm" disabled>
                        <Sparkles data-icon="inline-start" />
                        AI
                    </Button>
                </span>
            </Tip>
        );
    }

    const run = async (request: () => Promise<AiResult>) => {
        setBusy(true);
        try {
            const result = await request();
            const before = getBody();
            setOpen(false);
            if (plainText(before)) setReview({ before, result, retry: () => void run(request) });
            else {
                onApply(result, "replace");
                toast.success("Draft written. Read it before sending.");
            }
        } catch (e) {
            toast.error("AI couldn’t finish", { description: errorMessage(e) });
        } finally {
            setBusy(false);
        }
    };

    const write = () => {
        if (instruction.trim().length < 3) return;
        void run(() => api.ai.compose({ instruction: instruction.trim(), to, threadId, tone: chosenTone }));
    };
    const rewrite = (action: RewriteAction) => {
        const html = getBody();
        void run(() =>
            api.ai.rewrite({ html, action, ...(action === "custom" ? { instruction: change.trim() } : {}) }),
        );
    };
    const apply = (how: "replace" | "append") => {
        if (!review) return;
        onApply(review.result, how);
        setReview(null);
    };

    return (
        <>
            <Popover
                open={open}
                onOpenChange={(next) => {
                    if (next) setTab(plainText(getBody()) ? "rewrite" : "write");
                    setOpen(next);
                }}
            >
                <PopoverTrigger render={<Button type="button" variant="ghost" size="sm" disabled={busy} />}>
                    {busy ? <Spinner data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
                    {busy ? "Writing…" : "AI"}
                </PopoverTrigger>
                <PopoverContent className="w-[min(25rem,calc(100vw-2rem))]" side="top" align="start">
                    <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
                        <TabsList className="w-full">
                            <TabsTrigger value="write">Write for me</TabsTrigger>
                            <TabsTrigger value="rewrite" disabled={!hasText}>
                                Improve my draft
                            </TabsTrigger>
                        </TabsList>
                        <TabsContent value="write" className="space-y-3 pt-2">
                            <Field className="gap-1.5">
                                <FieldLabel htmlFor="ai-instruction">What should the email say?</FieldLabel>
                                <Textarea
                                    id="ai-instruction"
                                    className="field-sizing-fixed h-20 resize-none"
                                    value={instruction}
                                    onChange={(e) => setInstruction(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey)) return;
                                        e.preventDefault();
                                        e.stopPropagation();
                                        write();
                                    }}
                                    placeholder="Say it in a line or two"
                                    autoFocus
                                />
                            </Field>
                            <div className="flex flex-wrap gap-1">
                                {EXAMPLES.map((ex) => (
                                    <Button
                                        key={ex}
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        className="h-auto py-1 text-left font-normal whitespace-normal text-muted-foreground"
                                        onClick={() => setInstruction(ex)}
                                    >
                                        {ex}
                                    </Button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <OptionSelect
                                    value={chosenTone}
                                    onChange={setTone}
                                    options={options(TONE_LABELS)}
                                    label="Tone"
                                    size="sm"
                                    className="flex-1"
                                />
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={write}
                                    disabled={busy || instruction.trim().length < 3}
                                >
                                    {busy && <Spinner data-icon="inline-start" />}
                                    Write
                                </Button>
                            </div>
                        </TabsContent>
                        <TabsContent value="rewrite" className="space-y-3 pt-2">
                            <div className="grid grid-cols-2 gap-1.5">
                                {REWRITES.map((r) => (
                                    <Button
                                        key={r.action}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={busy}
                                        onClick={() => rewrite(r.action)}
                                    >
                                        {r.label}
                                    </Button>
                                ))}
                            </div>
                            <form
                                className="flex gap-2"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (change.trim().length >= 3) rewrite("custom");
                                }}
                            >
                                <Input
                                    value={change}
                                    onChange={(e) => setChange(e.target.value)}
                                    placeholder="Or describe the change"
                                    aria-label="Describe the change"
                                />
                                <Button type="submit" disabled={busy || change.trim().length < 3}>
                                    Go
                                </Button>
                            </form>
                        </TabsContent>
                    </Tabs>
                    <p className="text-xs text-muted-foreground">
                        Uses the contact, this conversation and your Knowledge base. Nothing is sent or replaced until
                        you say so.
                    </p>
                </PopoverContent>
            </Popover>

            <Dialog open={review !== null} onOpenChange={(next) => !next && setReview(null)}>
                <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Review the AI version</DialogTitle>
                        <DialogDescription>Your draft stays as it is until you choose.</DialogDescription>
                    </DialogHeader>
                    {review && (
                        <>
                            <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto md:grid-cols-2">
                                <Version title="Your draft" html={review.before} muted />
                                <Version title="AI version" html={review.result.html} />
                            </div>
                            <AiWarnings warnings={review.result.warnings} />
                        </>
                    )}
                    <DialogFooter className="sm:justify-between">
                        <Button variant="ghost" onClick={() => setReview(null)}>
                            Keep my draft
                        </Button>
                        <div className="flex flex-col-reverse gap-2 sm:flex-row">
                            <Button variant="outline" onClick={() => review?.retry()} disabled={busy}>
                                {busy && <Spinner data-icon="inline-start" />}
                                Try again
                            </Button>
                            <Button variant="outline" onClick={() => apply("append")} disabled={busy}>
                                Add below
                            </Button>
                            <Button onClick={() => apply("replace")} disabled={busy}>
                                Replace my draft
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function Version({ title, html, muted }: { title: string; html: string; muted?: boolean }) {
    return (
        <FlatCard className="min-h-0 bg-transparent">
            <FlatCardHeader
                level="h3"
                title={<span className="text-xs text-muted-foreground">{title}</span>}
                className="px-3 py-1 [.border-b]:pb-1"
            />
            <SafeHtml html={html} className={muted ? "opacity-75" : undefined} />
        </FlatCard>
    );
}

export function AiWarnings({ warnings, className }: { warnings: string[]; className?: string }) {
    if (warnings.length === 0) return null;
    return (
        <Alert className={className}>
            <TriangleAlert className="text-warning" aria-hidden />
            <AlertTitle>Check before sending</AlertTitle>
            <AlertDescription>
                <ul className="list-disc pl-4">
                    {warnings.map((w) => (
                        <li key={w}>{w}</li>
                    ))}
                </ul>
            </AlertDescription>
        </Alert>
    );
}
