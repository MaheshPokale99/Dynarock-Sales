"use client";

import { CheckCircle2, Sparkles } from "lucide-react";
import Link from "next/link";
import { FlatCard, RowItem } from "@/components/common/flat-card";
import { IntentBadge } from "@/components/common/intent-badge";
import { EmptyState, ErrorState, PageHeader } from "@/components/common/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAiStatus, useSuggestionCounts, useSuggestions } from "@/hooks/use-ai";
import { useTeam } from "@/hooks/use-team";
import { useUrlParams } from "@/hooks/use-url-params";
import { errorMessage, type SuggestionStatus } from "@/lib/api";
import { displayName, listTime } from "@/lib/mail-format";
import { SuggestionCard } from "./suggestion-card";

function History({ status }: { status: Extract<SuggestionStatus, "sent" | "rejected"> }) {
    const list = useSuggestions({ status });
    const { data: team } = useTeam();
    const names = new Map((team ?? []).map((m) => [m.id, m.name]));

    if (list.isError) return <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />;
    if (list.isPending) return <Skeleton className="h-40 rounded-lg" />;
    if (list.data.length === 0)
        return <EmptyState icon={Sparkles} title={status === "sent" ? "Nothing sent yet" : "Nothing rejected"} />;
    return (
        <FlatCard>
            <ul className="divide-y">
                {list.data.map((s) => (
                    <li key={s.id}>
                        <RowItem render={<Link href={`/inbox?f=all&t=${s.threadId}`} />} className="flex-wrap gap-y-1">
                            <span className="w-40 truncate text-sm font-medium">
                                {s.forMessage ? displayName(s.forMessage.from) : "Client"}
                            </span>
                            <span className="min-w-40 flex-1 truncate text-sm text-muted-foreground">
                                {status === "rejected" && s.rejectionReason ? s.rejectionReason : s.thread?.subject}
                            </span>
                            {s.intent && <IntentBadge intent={s.intent} />}
                            {status === "sent" && s.editedBeforeSend && <Badge variant="secondary">Edited</Badge>}
                            <span className="text-xs text-muted-foreground">
                                {s.reviewedBy ? `${names.get(s.reviewedBy) ?? "Someone"}, ` : ""}
                                {s.reviewedAt ? listTime(s.reviewedAt) : ""}
                            </span>
                        </RowItem>
                    </li>
                ))}
            </ul>
        </FlatCard>
    );
}

export function ApprovalsPage() {
    const { get, set } = useUrlParams();
    const pending = useSuggestions({ status: "pending" });
    const counts = useSuggestionCounts();
    const { data: ai } = useAiStatus();
    const waiting = counts.data?.pending ?? 0;

    return (
        <>
            <PageHeader
                title="Approvals"
                description="Replies the AI drafted for clients who wrote in. Nothing is sent until someone approves it."
            />
            {ai && !ai.enabled && (
                <Alert className="mb-4">
                    <Sparkles aria-hidden />
                    <AlertTitle>AI is off</AlertTitle>
                    <AlertDescription>
                        New replies aren’t drafted until a Gemini key is added on the server.
                    </AlertDescription>
                </Alert>
            )}
            <Tabs
                value={get("tab") || "pending"}
                onValueChange={(v) => set({ tab: v === "pending" ? null : (v as string) })}
            >
                <TabsList>
                    <TabsTrigger value="pending">Waiting{waiting > 0 ? ` (${waiting})` : ""}</TabsTrigger>
                    <TabsTrigger value="sent">Sent</TabsTrigger>
                    <TabsTrigger value="rejected">Rejected</TabsTrigger>
                </TabsList>
                <TabsContent value="pending" className="space-y-4 pt-2">
                    {pending.isError ? (
                        <ErrorState message={errorMessage(pending.error)} onRetry={() => void pending.refetch()} />
                    ) : pending.isPending ? (
                        <Skeleton className="h-80 rounded-lg" />
                    ) : pending.data.length === 0 ? (
                        <EmptyState
                            icon={CheckCircle2}
                            title="Nothing to approve"
                            description="Drafts appear here when clients write back."
                        />
                    ) : (
                        pending.data.map((s) => <SuggestionCard key={s.id} suggestion={s} />)
                    )}
                </TabsContent>
                <TabsContent value="sent" className="pt-2">
                    <History status="sent" />
                </TabsContent>
                <TabsContent value="rejected" className="pt-2">
                    <History status="rejected" />
                </TabsContent>
            </Tabs>
        </>
    );
}
