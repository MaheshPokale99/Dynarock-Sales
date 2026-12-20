"use client";

import { Eye, PenLine, Plus, Star, WandSparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { FlatCard } from "@/components/common/flat-card";
import { EmptyState } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardFooter, CardHeader } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useUpdateProfile } from "@/hooks/use-auth";
import { useMailbox } from "@/hooks/use-mail";
import { usePreferences, useUpdatePreferences } from "@/hooks/use-preferences";
import { useWorkspace } from "@/hooks/use-workspace";
import { errorMessage, type SendInput, type Signature, type User } from "@/lib/api";
import { plainText } from "@/lib/mail-format";
import { professionalSignature } from "@/lib/signature";
import { cn } from "@/lib/utils";
import { EmailPreviewDialog } from "../compose/email-preview";
import { RichEditor } from "../compose/rich-editor";
import { SafeHtml } from "../compose/safe-html";
import { SettingsGroup, SettingsSection, SwitchRow } from "./setting-row";

const MAX_SIGNATURES = 10;
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);

export function SignaturesSection({ user }: { user: User }) {
    const update = useUpdateProfile();
    const { signatureOnReplies } = usePreferences();
    const savePreferences = useUpdatePreferences();
    const { data: workspace } = useWorkspace();
    const { data: mailbox } = useMailbox();
    const [editing, setEditing] = useState<Signature | null>(null);
    const [preview, setPreview] = useState<SendInput | null>(null);
    const list = user.signatures;

    const save = (signatures: Signature[], done: string, defaultSignatureId = user.defaultSignatureId) =>
        update.mutate(
            {
                signatures,
                defaultSignatureId: signatures.some((s) => s.id === defaultSignatureId)
                    ? defaultSignatureId
                    : (signatures[0]?.id ?? null),
            },
            {
                onSuccess: () => {
                    toast.success(done);
                    setEditing(null);
                },
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    const build = () =>
        professionalSignature({
            name: user.name,
            designation: user.designation,
            phone: user.phone,
            email: mailbox?.address ?? user.email,
            company: workspace?.company.name ?? "",
            websiteUrl: workspace?.company.websiteUrl ?? "",
            color: workspace?.brand.color ?? "#111111",
        });

    return (
        <SettingsSection
            title="Signatures"
            description="Added once, below your message and above any quoted text. Pick a different one while writing if you need to."
            actions={
                !editing && (
                    <Button
                        size="sm"
                        disabled={list.length >= MAX_SIGNATURES}
                        onClick={() => setEditing({ id: newId(), name: list.length ? "" : "Standard", html: build() })}
                    >
                        <Plus data-icon="inline-start" />
                        New signature
                    </Button>
                )
            }
        >
            {editing ? (
                <SignatureEditor
                    key={editing.id}
                    signature={editing}
                    isNew={!list.some((s) => s.id === editing.id)}
                    saving={update.isPending}
                    onBuild={build}
                    onCancel={() => setEditing(null)}
                    onSave={(next) =>
                        save(
                            list.some((s) => s.id === next.id)
                                ? list.map((s) => (s.id === next.id ? next : s))
                                : [...list, next],
                            "Signature saved",
                        )
                    }
                />
            ) : list.length === 0 ? (
                <EmptyState
                    icon={PenLine}
                    title="No signature yet"
                    description="Start from one built with your name, designation, phone and company website."
                />
            ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                    {list.map((s) => {
                        const isDefault = s.id === user.defaultSignatureId;
                        return (
                            <FlatCard key={s.id} className={cn(isDefault && "border-info")}>
                                <CardHeader className="flex items-center gap-2 rounded-none border-b px-3 py-2 [.border-b]:pb-2">
                                    <span className="truncate text-sm font-medium">{s.name}</span>
                                    {isDefault && <Badge variant="secondary">Default</Badge>}
                                </CardHeader>
                                <SafeHtml
                                    html={s.html}
                                    className="email-editor max-h-48 flex-1 overflow-hidden px-3 py-3"
                                />
                                <CardFooter className="gap-1 bg-transparent px-2 py-1.5">
                                    <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>
                                        <PenLine data-icon="inline-start" />
                                        Edit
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
                                                subject: "Signature preview",
                                                html: "<p>Dear Dr. Rao,</p><p>Thank you for your time today. I have attached the overview we discussed.</p>",
                                                attachmentFileIds: [],
                                                format: "simple",
                                                signatureId: s.id,
                                            })
                                        }
                                    >
                                        <Eye data-icon="inline-start" />
                                        Preview
                                    </Button>
                                    {!isDefault && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={update.isPending}
                                            onClick={() => save(list, `${s.name} is now the default`, s.id)}
                                        >
                                            <Star data-icon="inline-start" />
                                            Make default
                                        </Button>
                                    )}
                                    <span className="ml-auto">
                                        <ConfirmDelete
                                            name={s.name}
                                            what="signature"
                                            onConfirm={() =>
                                                save(
                                                    list.filter((x) => x.id !== s.id),
                                                    "Signature deleted",
                                                )
                                            }
                                        />
                                    </span>
                                </CardFooter>
                            </FlatCard>
                        );
                    })}
                </div>
            )}
            <SettingsGroup>
                <SwitchRow
                    label="Add the signature to replies and forwards"
                    description="New emails always get your default signature."
                    checked={signatureOnReplies}
                    onChange={(v) => savePreferences.mutate({ signatureOnReplies: v })}
                />
            </SettingsGroup>
            <EmailPreviewDialog input={preview} onClose={() => setPreview(null)} />
        </SettingsSection>
    );
}

function SignatureEditor({
    signature,
    isNew,
    saving,
    onBuild,
    onCancel,
    onSave,
}: {
    signature: Signature;
    isNew: boolean;
    saving: boolean;
    onBuild: () => string;
    onCancel: () => void;
    onSave: (signature: Signature) => void;
}) {
    const [name, setName] = useState(signature.name);
    const [html, setHtml] = useState(signature.html);
    const [version, setVersion] = useState(0);

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                onSave({ id: signature.id, name: name.trim(), html });
            }}
        >
            <FlatCard className="gap-3 p-4">
                <div className="flex flex-wrap items-end gap-3">
                    <Field className="max-w-64">
                        <FieldLabel htmlFor="signature-name">Name</FieldLabel>
                        <Input
                            id="signature-name"
                            value={name}
                            maxLength={60}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Standard, Short, Hindi…"
                            autoFocus={isNew}
                        />
                    </Field>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setHtml(onBuild());
                            setVersion((v) => v + 1);
                        }}
                    >
                        <WandSparkles data-icon="inline-start" />
                        Rebuild from my profile
                    </Button>
                </div>
                <FlatCard>
                    <RichEditor
                        key={version}
                        initialHtml={html}
                        onChange={setHtml}
                        label="Signature"
                        placeholder="Your name, designation and phone"
                        className="max-h-80"
                    />
                </FlatCard>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={saving || !name.trim() || !plainText(html)}>
                        {saving && <Spinner data-icon="inline-start" />}
                        Save signature
                    </Button>
                </div>
            </FlatCard>
        </form>
    );
}
