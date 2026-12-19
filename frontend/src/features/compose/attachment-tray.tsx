"use client";

import { FileText, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { DraftAttachment, MessageAttachment } from "@/lib/api";
import { fileSize } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { MAX_TOTAL_BYTES } from "./compose-types";
import type { UploadItem } from "./use-uploads";

const chip =
    "relative flex h-8 max-w-64 items-center gap-2 overflow-hidden rounded-md border bg-card pr-1 pl-2 text-xs";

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
                            <label className={cn(chip, "cursor-pointer pr-2", !checked && "opacity-60")}>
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
                            </label>
                        </li>
                    );
                })}
                {files.map((a) => (
                    <li key={a.fileId} className={chip}>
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
                    </li>
                ))}
                {uploads.map((u) => (
                    <li key={u.key} className={cn(chip, u.error && "border-destructive/60")} title={u.error ?? u.name}>
                        <span className="truncate">{u.name}</span>
                        <span
                            className={cn("shrink-0 text-muted-foreground tabular-nums", u.error && "text-destructive")}
                        >
                            {u.error ? "Failed" : `${Math.round(u.progress * 100)}%`}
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
                            <span
                                className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-info transition-transform"
                                style={{ transform: `scaleX(${u.progress})` }}
                                aria-hidden
                            />
                        )}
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
