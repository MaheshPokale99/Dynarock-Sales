"use client";

import { FilePen, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { RowButton } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { EmptyState, ErrorState } from "@/components/common/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteDraft, useDrafts } from "@/hooks/use-mail";
import { api, errorMessage, type Draft } from "@/lib/api";
import { listTime, plainText } from "@/lib/mail-format";
import { stripLegacySignature } from "@/lib/signature";
import { useCompose } from "../compose/compose-provider";
import { initFromDraft } from "../compose/compose-types";

export function DraftsList() {
    const drafts = useDrafts();
    const remove = useDeleteDraft();
    const compose = useCompose();

    const discard = (d: Draft) =>
        remove.mutate(d.id, {
            onSuccess: () =>
                toast.success("Draft deleted", {
                    action: {
                        label: "Undo",
                        onClick: () => {
                            const body: Partial<Draft> = { ...d };
                            delete body.id;
                            delete body.updatedAt;
                            void api.drafts
                                .create(body)
                                .then(() => drafts.refetch())
                                .catch((e: unknown) => toast.error(errorMessage(e)));
                        },
                    },
                }),
            onError: (e) => toast.error(errorMessage(e)),
        });

    if (drafts.isError)
        return (
            <div className="p-4">
                <ErrorState message={errorMessage(drafts.error)} onRetry={() => void drafts.refetch()} />
            </div>
        );
    if (drafts.isPending)
        return (
            <div className="space-y-2 p-3" role="status" aria-label="Loading drafts">
                <Skeleton className="h-12" />
                <Skeleton className="h-12" />
            </div>
        );
    if (drafts.data.length === 0) {
        return (
            <EmptyState
                bordered={false}
                icon={FilePen}
                title="No drafts"
                description="Unsent emails are saved here automatically."
            />
        );
    }

    return (
        <ul aria-label="Drafts">
            {drafts.data.map((d) => (
                <li key={d.id} className="flex items-center gap-2 border-b pr-2 hover:bg-muted/60">
                    <RowButton
                        className="flex-1 flex-col items-stretch gap-0 hover:bg-transparent dark:hover:bg-transparent"
                        onClick={() => compose.open(initFromDraft(d))}
                    >
                        <div className="flex items-baseline gap-2 text-sm">
                            <span className="min-w-0 truncate">
                                {d.to.join(", ") || <span className="text-muted-foreground">No recipients yet</span>}
                            </span>
                            {d.mode !== "new" && (
                                <span className="shrink-0 text-xs text-muted-foreground">
                                    {d.mode === "forward" ? "Forward" : "Reply"}
                                </span>
                            )}
                            <time className="ml-auto shrink-0 text-xs text-muted-foreground" dateTime={d.updatedAt}>
                                {listTime(d.updatedAt)}
                            </time>
                        </div>
                        <div className="flex items-center gap-1.5 text-sm">
                            <span className="min-w-0 truncate">{d.subject || "(no subject)"}</span>
                            {d.attachments.length > 0 && (
                                <Paperclip
                                    className="size-3.5 shrink-0 text-muted-foreground"
                                    aria-label="Has attachments"
                                />
                            )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                            {plainText(stripLegacySignature(d.html)) || "Empty"}
                        </p>
                    </RowButton>
                    <IconButton label="Delete draft" onClick={() => discard(d)} disabled={remove.isPending}>
                        <Trash2 aria-hidden />
                    </IconButton>
                </li>
            ))}
        </ul>
    );
}
