"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, FileArchive, FileImage, FileSpreadsheet, FileText, Paperclip, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FlatCard, RowButton } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { ErrorState } from "@/components/common/page-header";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Item } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { api, errorMessage, type Message, type MessageAttachment } from "@/lib/api";
import { fileSize } from "@/lib/mail-format";

const iconFor = (a: MessageAttachment): LucideIcon => {
    if (a.mimeType.startsWith("image/")) return FileImage;
    if (/sheet|excel|csv/i.test(a.mimeType) || /\.(xlsx?|csv)$/i.test(a.filename)) return FileSpreadsheet;
    if (/zip|rar|7z|compressed/i.test(a.mimeType)) return FileArchive;
    if (/pdf|word|text|presentation/i.test(a.mimeType)) return FileText;
    return Paperclip;
};

const kindOf = (a: MessageAttachment) => {
    if (/^image\/(png|jpe?g|gif|webp|bmp)$/i.test(a.mimeType)) return "image" as const;
    if (a.mimeType === "application/pdf") return "pdf" as const;
    if (/^text\/(plain|csv)$/i.test(a.mimeType) && a.size < 1_000_000) return "text" as const;
    return null;
};

function saveBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function MessageAttachments({ message }: { message: Message }) {
    const [busy, setBusy] = useState<number | null>(null);
    const [preview, setPreview] = useState<MessageAttachment | null>(null);
    const files = message.attachments.filter(
        (a) => !(a.contentId && message.html.includes(`cid:${a.contentId.replace(/^<|>$/g, "")}`)),
    );
    if (files.length === 0) return null;

    const download = async (a: MessageAttachment) => {
        setBusy(a.index);
        try {
            saveBlob(await api.emails.attachment(message.id, a.index), a.filename);
        } catch (e) {
            toast.error(`Couldn’t download ${a.filename}`, { description: errorMessage(e) });
        } finally {
            setBusy(null);
        }
    };

    return (
        <section aria-label="Attachments" className="border-t pt-2.5">
            <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">
                {files.length} attachment{files.length === 1 ? "" : "s"}
            </h4>
            <ul className="flex flex-wrap gap-2">
                {files.map((a) => {
                    const Icon = iconFor(a);
                    const viewable = kindOf(a) !== null;
                    return (
                        <li key={a.index}>
                            <Item variant="outline" className="w-auto max-w-72 flex-nowrap gap-0 bg-background p-0">
                                <Tip label={viewable ? `Open ${a.filename}` : `Download ${a.filename}`}>
                                    <RowButton
                                        className="gap-2 rounded-l-lg py-1.5 pr-1 pl-2.5"
                                        onClick={() => (viewable ? setPreview(a) : void download(a))}
                                    >
                                        <Icon className="size-5 shrink-0 text-info" aria-hidden />
                                        <span className="min-w-0">
                                            <span className="block truncate text-sm">{a.filename}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {fileSize(a.size)}
                                            </span>
                                        </span>
                                    </RowButton>
                                </Tip>
                                <IconButton
                                    label={`Download ${a.filename}`}
                                    onClick={() => void download(a)}
                                    disabled={busy === a.index}
                                    className="mx-1"
                                >
                                    {busy === a.index ? <Spinner /> : <Download aria-hidden />}
                                </IconButton>
                            </Item>
                        </li>
                    );
                })}
            </ul>
            <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
                <DialogContent className="flex h-[92svh] flex-col sm:max-w-5xl">
                    {preview && (
                        <AttachmentPreview
                            key={preview.index}
                            messageId={message.id}
                            file={preview}
                            onDownload={() => void download(preview)}
                        />
                    )}
                </DialogContent>
            </Dialog>
        </section>
    );
}

function AttachmentPreview({
    messageId,
    file,
    onDownload,
}: {
    messageId: string;
    file: MessageAttachment;
    onDownload: () => void;
}) {
    const kind = kindOf(file);
    const query = useQuery({
        queryKey: ["attachment", messageId, file.index],
        queryFn: async () => {
            const blob = await api.emails.attachment(messageId, file.index);
            return { blob, text: kind === "text" ? await blob.text() : "" };
        },
        staleTime: Infinity,
        gcTime: 60_000,
    });
    const [url, setUrl] = useState<string | null>(null);
    const data = query.data;
    useEffect(() => {
        if (!data || kind === "text") return;
        const type = kind === "pdf" ? "application/pdf" : file.mimeType;
        const next = URL.createObjectURL(new Blob([data.blob], { type }));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setUrl(next);
        return () => URL.revokeObjectURL(next);
    }, [data, kind, file.mimeType]);

    return (
        <>
            <DialogHeader className="flex-row items-center gap-3 pr-8">
                <div className="min-w-0 flex-1">
                    <DialogTitle className="truncate leading-6">{file.filename}</DialogTitle>
                    <DialogDescription>{fileSize(file.size)}</DialogDescription>
                </div>
                <Button variant="outline" size="sm" onClick={onDownload}>
                    <Download data-icon="inline-start" />
                    Download
                </Button>
            </DialogHeader>
            <FlatCard className="min-h-0 flex-1 items-center justify-center overflow-auto bg-muted">
                {query.isError ? (
                    <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
                ) : kind === "text" && data ? (
                    <pre className="size-full overflow-auto bg-card p-4 font-mono text-xs whitespace-pre-wrap">
                        {data.text}
                    </pre>
                ) : !url ? (
                    <Spinner />
                ) : kind === "pdf" ? (
                    <iframe src={url} title={file.filename} className="size-full" />
                ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={file.filename} className="max-h-full max-w-full object-contain" />
                )}
            </FlatCard>
        </>
    );
}
