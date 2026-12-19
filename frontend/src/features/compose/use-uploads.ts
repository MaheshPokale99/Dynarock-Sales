"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api, errorMessage, type DraftAttachment } from "@/lib/api";
import { fileSize } from "@/lib/mail-format";
import { MAX_FILES, MAX_TOTAL_BYTES } from "./compose-types";

export interface UploadItem {
    key: number;
    name: string;
    size: number;
    progress: number;
    error: string | null;
    file: File;
    controller: AbortController;
}

let nextKey = 1;
const BLOCKED = /\.(exe|bat|cmd|com|scr|msi|js|vbs|jar|ps1|cpl|hta)$/i;

export function useUploads(onStored: (file: DraftAttachment) => void) {
    const [items, setItems] = useState<UploadItem[]>([]);

    const patch = (key: number, change: Partial<UploadItem>) =>
        setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
    const drop = (key: number) => setItems((list) => list.filter((i) => i.key !== key));

    const start = async (item: UploadItem) => {
        try {
            const stored = await api.files.upload(
                item.file,
                (progress) => patch(item.key, { progress }),
                item.controller.signal,
            );
            drop(item.key);
            onStored({ fileId: stored.id, filename: stored.filename, mimeType: stored.mimeType, size: stored.size });
        } catch (e) {
            if (e instanceof DOMException && e.name === "AbortError") drop(item.key);
            else patch(item.key, { error: errorMessage(e), progress: 0 });
        }
    };

    const add = (files: File[], usedBytes: number, usedCount: number) => {
        let bytes = usedBytes + items.reduce((sum, i) => sum + i.size, 0);
        let count = usedCount + items.length;
        const accepted: UploadItem[] = [];
        for (const file of files) {
            if (BLOCKED.test(file.name)) {
                toast.error(`${file.name} can’t be emailed`, { description: "Gmail blocks this type of file." });
                continue;
            }
            if (file.size === 0) {
                toast.error(`${file.name} is empty`);
                continue;
            }
            if (count >= MAX_FILES) {
                toast.error(`You can attach up to ${MAX_FILES} files`);
                break;
            }
            if (bytes + file.size > MAX_TOTAL_BYTES) {
                toast.error(`${file.name} doesn’t fit`, {
                    description: `Attachments can be ${fileSize(MAX_TOTAL_BYTES)} in total. ${fileSize(Math.max(0, MAX_TOTAL_BYTES - bytes))} left.`,
                });
                continue;
            }
            bytes += file.size;
            count += 1;
            accepted.push({
                key: nextKey++,
                name: file.name,
                size: file.size,
                progress: 0,
                error: null,
                file,
                controller: new AbortController(),
            });
        }
        if (accepted.length === 0) return;
        setItems((list) => [...list, ...accepted]);
        for (const item of accepted) void start(item);
    };

    const cancel = (item: UploadItem) => {
        item.controller.abort();
        drop(item.key);
    };

    const retry = (item: UploadItem) => {
        const next = { ...item, error: null, progress: 0, controller: new AbortController() };
        patch(item.key, next);
        void start(next);
    };

    return { items, add, cancel, retry, busy: items.some((i) => !i.error) };
}
