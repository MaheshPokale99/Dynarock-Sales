"use client";

import type { Editor } from "@tiptap/react";
import { Copy, Eye, FileText, LibraryBig, Pencil, PenSquare, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { FlatCard } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { OptionSelect } from "@/components/common/option-select";
import { EmptyState, ErrorState, PageHeader } from "@/components/common/page-header";
import { SearchField } from "@/components/common/search-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/hooks/use-auth";
import { useAddStarters, useDeleteTemplate, useSaveTemplate, useTemplates } from "@/hooks/use-templates";
import { useUrlParams } from "@/hooks/use-url-params";
import { api, errorMessage, type EmailTemplate, type SendInput, type TemplateCategory } from "@/lib/api";
import { options, TEMPLATE_CATEGORY_LABELS } from "@/lib/labels";
import { plainText } from "@/lib/mail-format";
import { useCompose } from "../compose/compose-provider";
import { EmailPreviewDialog } from "../compose/email-preview";
import { RecipientInput } from "../compose/recipient-input";
import { RichEditor } from "../compose/rich-editor";
import { SafeHtml } from "../compose/safe-html";
import { ContentUpdate } from "../knowledge/content-update";

const ANY = "any";

const fields = (sender: string) => [
    { key: "contact.firstName", label: "First name", sample: "Meera" },
    { key: "contact.name", label: "Full name", sample: "Dr. Meera Rao" },
    { key: "contact.designation", label: "Designation", sample: "Principal" },
    { key: "organization.name", label: "College", sample: "XYZ Institute of Technology" },
    { key: "organization.city", label: "City", sample: "Pune" },
    { key: "sender.firstName", label: "Your first name", sample: sender.split(" ")[0] ?? sender },
];

const fill = (text: string, sender: string) =>
    fields(sender).reduce(
        (out, f) => out.replace(new RegExp(`{{\\s*${f.key.replace(".", "\\.")}\\s*}}`, "g"), f.sample),
        text,
    );

const unknownFields = (text: string) =>
    [...text.matchAll(/{{\s*([^}]*?)\s*}}/g)]
        .map((m) => m[1] ?? "")
        .filter((key) => !fields("").some((f) => f.key === key));

function TemplateDialog({
    template,
    copy,
    onClose,
}: {
    template: EmailTemplate | null;
    copy: boolean;
    onClose: () => void;
}) {
    const save = useSaveTemplate();
    const { data: me } = useMe();
    const sender = me?.name ?? "Asha";
    const [name, setName] = useState(template ? (copy ? `${template.name} (copy)` : template.name) : "");
    const [category, setCategory] = useState<TemplateCategory>(template?.category ?? "intro");
    const [subject, setSubject] = useState(template?.subject ?? "");
    const [html, setHtml] = useState(template?.html ?? "<p>Dear {{contact.firstName}},</p><p></p>");
    const [editor, setEditor] = useState<Editor | null>(null);
    const unknown = [...new Set(unknownFields(`${subject} ${plainText(html)}`))];

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        save.mutate(
            { id: copy ? undefined : template?.id, name: name.trim(), category, subject: subject.trim(), html },
            {
                onSuccess: () => {
                    toast.success("Template saved");
                    onClose();
                },
            },
        );
    };

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-h-[94svh] overflow-y-auto sm:max-w-5xl">
                <form onSubmit={submit} noValidate className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>{template && !copy ? "Edit template" : "New template"}</DialogTitle>
                        <DialogDescription>
                            Fields are filled in from the contact when someone uses it. Signatures are added when
                            sending.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
                        <div className="min-w-0 space-y-3">
                            {save.isError && (
                                <Alert variant="destructive">
                                    <AlertDescription>{errorMessage(save.error)}</AlertDescription>
                                </Alert>
                            )}
                            <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
                                <Field>
                                    <FieldLabel htmlFor="t-name">Name</FieldLabel>
                                    <Input
                                        id="t-name"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        autoFocus
                                    />
                                </Field>
                                <Field>
                                    <FieldLabel htmlFor="t-cat">Category</FieldLabel>
                                    <OptionSelect
                                        id="t-cat"
                                        className="w-full"
                                        value={category}
                                        onChange={setCategory}
                                        options={options(TEMPLATE_CATEGORY_LABELS)}
                                    />
                                </Field>
                            </div>
                            <Field>
                                <FieldLabel htmlFor="t-subject">Subject</FieldLabel>
                                <Input
                                    id="t-subject"
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="One platform for {{organization.name}}"
                                />
                            </Field>
                            <FlatCard className="bg-transparent">
                                <RichEditor
                                    className="max-h-[38svh]"
                                    initialHtml={html}
                                    onChange={setHtml}
                                    onEditor={setEditor}
                                />
                            </FlatCard>
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-muted-foreground">Insert</span>
                                {fields(sender).map((f) => (
                                    <Button
                                        key={f.key}
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        onClick={() => editor?.chain().focus().insertContent(`{{${f.key}}}`).run()}
                                    >
                                        {f.label}
                                    </Button>
                                ))}
                            </div>
                            {unknown.length > 0 && (
                                <p className="text-sm text-warning">
                                    These fields don’t exist and would stay empty: {unknown.join(", ")}
                                </p>
                            )}
                        </div>
                        <FlatCard className="min-w-0 bg-muted/30 max-lg:hidden">
                            <CardHeader className="rounded-none border-b px-3 py-2 [.border-b]:pb-2">
                                <CardDescription className="text-xs font-medium">
                                    With sample details filled in
                                </CardDescription>
                            </CardHeader>
                            <div className="border-b px-4 py-2 text-sm font-semibold">
                                {fill(subject, sender) || "(no subject)"}
                            </div>
                            <SafeHtml
                                html={fill(html, sender)}
                                className="email-editor max-h-[45svh] overflow-y-auto px-4 py-3"
                            />
                        </FlatCard>
                    </div>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                        <Button type="submit" disabled={save.isPending || !name.trim() || !plainText(html)}>
                            {save.isPending && <Spinner data-icon="inline-start" />}
                            Save template
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function UseDialog({ template, onClose }: { template: EmailTemplate; onClose: () => void }) {
    const compose = useCompose();
    const [to, setTo] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    const start = async () => {
        setBusy(true);
        try {
            const filled = await api.templates.render(template.id, to);
            compose.open({ to, subject: filled.subject, bodyHtml: filled.html });
            onClose();
        } catch (e) {
            toast.error(errorMessage(e));
            setBusy(false);
        }
    };

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Write with “{template.name}”</DialogTitle>
                    <DialogDescription>
                        Say who it’s for, so their name and college are filled in. You can edit everything before
                        sending.
                    </DialogDescription>
                </DialogHeader>
                <FlatCard className="bg-transparent">
                    <RecipientInput label="To" value={to} onChange={setTo} autoFocus />
                </FlatCard>
                <DialogFooter>
                    <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                    <Button onClick={() => void start()} disabled={busy}>
                        {busy && <Spinner data-icon="inline-start" />}
                        {to.length ? "Start email" : "Start without a recipient"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function TemplatesPage() {
    const { data: me } = useMe();
    const { get, set } = useUrlParams();
    const templates = useTemplates();
    const remove = useDeleteTemplate();
    const starters = useAddStarters();
    const [editing, setEditing] = useState<{ template: EmailTemplate | null; copy: boolean } | null>(null);
    const [using, setUsing] = useState<EmailTemplate | null>(null);
    const [preview, setPreview] = useState<SendInput | null>(null);
    const canEdit = (t: EmailTemplate) => me?.role === "admin" || (t.createdBy !== null && t.createdBy === me?.id);
    const q = get("q").toLowerCase();
    const category = get("category") in TEMPLATE_CATEGORY_LABELS ? get("category") : ANY;
    const list = (templates.data ?? []).filter(
        (t) =>
            (category === ANY || t.category === category) &&
            (!q || `${t.name} ${t.subject} ${plainText(t.html)}`.toLowerCase().includes(q)),
    );

    const addStarters = () =>
        starters.mutate(undefined, {
            onSuccess: (r) =>
                toast.success(r.added ? `${r.added} templates added` : "You already have all of the starter templates"),
            onError: (e) => toast.error(errorMessage(e)),
        });

    return (
        <>
            <PageHeader
                title="Templates"
                actions={
                    <>
                        {me?.role === "admin" && (
                            <Button variant="outline" onClick={addStarters} disabled={starters.isPending}>
                                {starters.isPending ? (
                                    <Spinner data-icon="inline-start" />
                                ) : (
                                    <LibraryBig data-icon="inline-start" />
                                )}
                                Add starter templates
                            </Button>
                        )}
                        <Button onClick={() => setEditing({ template: null, copy: false })}>
                            <Plus data-icon="inline-start" />
                            New template
                        </Button>
                    </>
                }
            />
            <ContentUpdate />
            <div className="mb-3 flex flex-wrap gap-2">
                <SearchField
                    key={get("q")}
                    value={get("q")}
                    onSearch={(v) => set({ q: v || null })}
                    placeholder="Search templates"
                    label="Search templates"
                />
                <OptionSelect
                    label="Category"
                    value={category}
                    onChange={(v) => set({ category: v === ANY ? null : v })}
                    options={[{ value: ANY, label: "Any category" }, ...options(TEMPLATE_CATEGORY_LABELS)]}
                />
            </div>
            {templates.isError ? (
                <ErrorState message={errorMessage(templates.error)} onRetry={() => void templates.refetch()} />
            ) : templates.isPending ? (
                <Skeleton className="h-64 rounded-lg" />
            ) : list.length === 0 ? (
                <EmptyState
                    icon={FileText}
                    title={templates.data.length ? "No matching templates" : "No templates yet"}
                    description={
                        templates.data.length ? "Try another search or category." : "Save an email you send often."
                    }
                />
            ) : (
                <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                    {list.map((t) => (
                        <FlatCard key={t.id} role="article">
                            <CardContent className="flex-1 space-y-1 pt-3 pb-2">
                                <div className="flex items-center gap-2">
                                    <h3 className="min-w-0 flex-1 truncate font-medium">{t.name}</h3>
                                    <Badge variant="secondary">{TEMPLATE_CATEGORY_LABELS[t.category]}</Badge>
                                </div>
                                <p className="truncate text-sm">{t.subject || "(no subject)"}</p>
                                <p className="line-clamp-2 text-sm text-muted-foreground">{plainText(t.html)}</p>
                            </CardContent>
                            <CardFooter className="gap-1 bg-transparent py-1 pr-1.5 pl-2">
                                <Button variant="ghost" size="sm" onClick={() => setUsing(t)}>
                                    <PenSquare data-icon="inline-start" />
                                    Use
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                        setPreview({
                                            mode: "new",
                                            to: [],
                                            cc: [],
                                            bcc: [],
                                            subject: fill(t.subject, me?.name ?? ""),
                                            html: fill(t.html, me?.name ?? ""),
                                            attachmentFileIds: [],
                                            signatureId: "default",
                                        })
                                    }
                                >
                                    <Eye data-icon="inline-start" />
                                    Preview
                                </Button>
                                <span className="ml-auto truncate pr-1 text-xs text-muted-foreground">
                                    {t.usageCount ? `Used ${t.usageCount}×` : "Not used yet"}
                                </span>
                                {canEdit(t) && (
                                    <IconButton label="Edit" onClick={() => setEditing({ template: t, copy: false })}>
                                        <Pencil aria-hidden />
                                    </IconButton>
                                )}
                                <IconButton label="Duplicate" onClick={() => setEditing({ template: t, copy: true })}>
                                    <Copy aria-hidden />
                                </IconButton>
                                {canEdit(t) && (
                                    <ConfirmDelete
                                        name={t.name}
                                        what="template"
                                        onConfirm={() =>
                                            remove.mutate(t.id, {
                                                onSuccess: () => toast.success(`${t.name} deleted`),
                                                onError: (e) => toast.error(errorMessage(e)),
                                            })
                                        }
                                    />
                                )}
                            </CardFooter>
                        </FlatCard>
                    ))}
                </div>
            )}
            {editing && (
                <TemplateDialog
                    key={`${editing.template?.id ?? "new"}-${editing.copy}`}
                    template={editing.template}
                    copy={editing.copy}
                    onClose={() => setEditing(null)}
                />
            )}
            {using && <UseDialog template={using} onClose={() => setUsing(null)} />}
            <EmailPreviewDialog input={preview} onClose={() => setPreview(null)} />
        </>
    );
}
