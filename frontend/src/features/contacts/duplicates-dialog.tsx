"use client";

import { CheckCircle2, Merge } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FlatCard } from "@/components/common/flat-card";
import { EmptyState, ErrorState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { CardDescription, CardHeader } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useDuplicates, useMergeContacts } from "@/hooks/use-contacts";
import { errorMessage, type DuplicateGroups } from "@/lib/api";
import { listTime } from "@/lib/mail-format";

export function DuplicatesDialog({
    open,
    onOpenChange,
    canMerge,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    canMerge: boolean;
}) {
    const duplicates = useDuplicates(open);
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Possible duplicates</DialogTitle>
                    <DialogDescription>
                        {canMerge
                            ? "Choose who to keep. Conversations, notes and reminders move to them, and both addresses keep working."
                            : "Only admins can merge contacts. Show them this list if something needs joining up."}
                    </DialogDescription>
                </DialogHeader>
                {duplicates.isError ? (
                    <ErrorState message={errorMessage(duplicates.error)} onRetry={() => void duplicates.refetch()} />
                ) : duplicates.isPending ? (
                    <Skeleton className="h-48 rounded-lg" />
                ) : duplicates.data.groups.length === 0 ? (
                    <EmptyState bordered={false} icon={CheckCircle2} title="No duplicates found" />
                ) : (
                    <div className="space-y-3">
                        {duplicates.data.groups.map((g) => (
                            <Group key={g.contacts.map((c) => c.id).join()} group={g} canMerge={canMerge} />
                        ))}
                        {duplicates.data.total > duplicates.data.groups.length && (
                            <p className="text-center text-xs text-muted-foreground">
                                Showing the first {duplicates.data.groups.length} of {duplicates.data.total}.
                            </p>
                        )}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

function Group({ group, canMerge }: { group: DuplicateGroups["groups"][number]; canMerge: boolean }) {
    const merge = useMergeContacts();
    const [keep, setKeep] = useState(group.contacts[0]?.id ?? "");
    const [busy, setBusy] = useState(false);

    const run = async () => {
        setBusy(true);
        try {
            for (const c of group.contacts) if (c.id !== keep) await merge.mutateAsync({ keepId: keep, mergeId: c.id });
            toast.success("Contacts merged");
        } catch (e) {
            toast.error(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <FlatCard className="shrink-0 bg-transparent">
            <CardHeader className="flex items-center justify-between gap-2 rounded-none border-b bg-muted/40 px-3 py-1.5 [.border-b]:pb-1.5">
                <CardDescription className="text-xs font-medium">{group.reason}</CardDescription>
                {canMerge && (
                    <Button size="xs" onClick={() => void run()} disabled={busy}>
                        {busy ? <Spinner data-icon="inline-start" /> : <Merge data-icon="inline-start" />}
                        Merge into the selected one
                    </Button>
                )}
            </CardHeader>
            <RadioGroup value={keep} onValueChange={(v) => setKeep(v as string)} className="gap-0 divide-y">
                {group.contacts.map((c) => (
                    <Label key={c.id} className="gap-3 px-3 py-2 leading-normal font-normal">
                        <RadioGroupItem value={c.id} disabled={!canMerge} aria-label={`Keep ${c.name || c.email}`} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{c.name || c.email}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                                {[c.email, c.phone, c.organization?.name].filter(Boolean).join(" · ")}
                            </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                            {c.lastContactedAt ? `Emailed ${listTime(c.lastContactedAt)}` : "Never emailed"}
                        </span>
                    </Label>
                ))}
            </RadioGroup>
        </FlatCard>
    );
}
