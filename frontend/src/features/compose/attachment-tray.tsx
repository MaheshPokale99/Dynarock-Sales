"use client";

import { FileText, RotateCw, X } from "lucide-react";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Item } from "@/components/ui/item";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import type { DraftAttachment, MessageAttachment } from "@/lib/api";
import { fileSize } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { MAX_TOTAL_BYTES } from "./compose-types";
import type { UploadItem } from "./use-uploads";

const chip = "relative h-8 w-auto max-w-64 flex-nowrap gap-2 overflow-hidden rounded-md bg-card py-0 pr-1 pl-2 text-xs";

export function AttachmentTray({
    files,
    uploads,
    original,
    forwarded,
    onRemove,
    onCancel,
    onRetry,
    onForwarded,
    totalBytes,
}: {
    files: DraftAttachment[];
    uploads: UploadItem[];
    original: MessageAttachment[];
    forwarded: number[];
    onRemove: (fileId: string) => void;
    onCancel: (item: UploadItem) => void;
    onRetry: (item: UploadItem) => void;
    onForwarded: (indexes: number[]) => void;
    totalBytes: number;
}) {
    if (files.length + uploads.length + original.length === 0) return null;
    const used = totalBytes / MAX_TOTAL_BYTES;
    return (
        <div className="max-h-32 space-y-1.5 overflow-y-auto border-t px-3 py-2">
            <ul className="flex flex-wrap gap-1.5" aria-label="Attachments">
                {original.map((a) => {
                    const checked = forwarded.includes(a.index);
                    return (
                        <li key={`o-${a.index}`}>
                            <Item
                                variant="outline"
                                size="xs"
                                render={<Label />}
                                className={cn(chip, "cursor-pointer pr-2 font-normal", !checked && "opacity-60")}
                            >
                                <Checkbox
                                    checked={checked}
                                    onCheckedChange={(on) =>
                                        onForwarded(
                                            on
                                                ? [...forwarded, a.index].sort((x, y) => x - y)
                                                : forwarded.filter((i) => i !== a.index),
                                        )
                                    }
                                    aria-label={`Include ${a.filename}`}
                                />
                                <span className="truncate">{a.filename}</span>
                                <span className="shrink-0 text-muted-foreground">{fileSize(a.size)}</span>
                            </Item>
                        </li>
                    );
                })}
                {files.map((a) => (
                    <li key={a.fileId}>
                        <Item variant="outline" size="xs" className={chip}>
                            <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="truncate" title={a.filename}>
                                {a.filename}
                            </span>
                            <span className="shrink-0 text-muted-foreground">{fileSize(a.size)}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => onRemove(a.fileId)}
                                aria-label={`Remove ${a.filename}`}
                            >
                                <X aria-hidden />
                            </Button>
                        </Item>
                    </li>
                ))}
                {uploads.map((u) => (
                    <li key={u.key}>
                        <Tip label={u.error ?? u.name}>
                            <Item variant="outline" size="xs" className={cn(chip, u.error && "border-destructive/60")}>
                                <span className="truncate">{u.name}</span>
                                <span
                                    className={cn(
                                        "shrink-0 text-muted-foreground tabular-nums",
                                        u.error && "text-destructive",
                                    )}
                                >
                                    {u.error ? "Failed" : `${Math.round(u.progress * 100)}%`}
                                    {u.error && <span className="sr-only">: {u.error}</span>}
                                </span>
                                {u.error && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        onClick={() => onRetry(u)}
                                        aria-label={`Try ${u.name} again`}
                                    >
                                        <RotateCw aria-hidden />
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    onClick={() => onCancel(u)}
                                    aria-label={u.error ? `Remove ${u.name}` : `Cancel ${u.name}`}
                                >
                                    <X aria-hidden />
                                </Button>
                                {!u.error && (
                                    <Progress
                                        value={Math.round(u.progress * 100)}
                                        aria-label={`Uploading ${u.name}`}
                                        className="absolute inset-x-0 bottom-0 gap-0 **:data-[slot=progress-indicator]:bg-info **:data-[slot=progress-track]:h-0.5 **:data-[slot=progress-track]:rounded-none"
                                    />
                                )}
                            </Item>
                        </Tip>
                    </li>
                ))}
            </ul>
            {used > 0.5 && (
                <p className={cn("text-xs text-muted-foreground", used > 1 && "text-destructive")}>
                    {fileSize(totalBytes)} of {fileSize(MAX_TOTAL_BYTES)} used
                </p>
            )}
        </div>
    );
}
