"use client";

import { ImageUp, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/common/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useUpdateProfile } from "@/hooks/use-auth";
import { errorMessage, type User } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/labels";
import { imageDataUrl } from "./image-file";
import { SettingsGroup, SettingsSection } from "./setting-row";

export function ProfileSection({ user }: { user: User }) {
    const update = useUpdateProfile();
    const picker = useRef<HTMLInputElement>(null);
    const [form, setForm] = useState({ name: user.name, designation: user.designation, phone: user.phone });
    const dirty =
        form.name.trim() !== user.name ||
        form.designation.trim() !== user.designation ||
        form.phone.trim() !== user.phone;
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm((f) => ({ ...f, [key]: e.target.value }));

    const saveAvatar = (avatar: string) =>
        update.mutate(
            { avatar },
            {
                onSuccess: () => toast.success(avatar ? "Picture updated" : "Picture removed"),
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    return (
        <SettingsSection title="Profile" description="How you appear to the team and in the emails you send.">
            <SettingsGroup>
                <div className="flex flex-wrap items-center gap-4 px-4 py-4">
                    <UserAvatar name={user.name} image={user.avatar} className="size-16 text-lg" />
                    <div className="min-w-0 flex-1 basis-48">
                        <div className="flex items-center gap-2 font-medium">
                            <span className="truncate">{user.name}</span>
                            <Badge variant="outline">{ROLE_LABELS[user.role]}</Badge>
                        </div>
                        <div className="truncate text-sm text-muted-foreground">{user.email}</div>
                    </div>
                    <Input
                        ref={picker}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        aria-label="Choose a profile picture"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            imageDataUrl(file, { maxWidth: 192, maxHeight: 192, square: true, type: "image/jpeg" })
                                .then(saveAvatar)
                                .catch((err: unknown) => toast.error(errorMessage(err)));
                        }}
                    />
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => picker.current?.click()}
                            disabled={update.isPending}
                        >
                            <ImageUp data-icon="inline-start" />
                            {user.avatar ? "Change picture" : "Add picture"}
                        </Button>
                        {user.avatar && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => saveAvatar("")}
                                disabled={update.isPending}
                            >
                                <Trash2 data-icon="inline-start" />
                                Remove
                            </Button>
                        )}
                    </div>
                </div>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        update.mutate(
                            {
                                name: form.name.trim(),
                                designation: form.designation.trim(),
                                phone: form.phone.trim(),
                            },
                            {
                                onSuccess: () => toast.success("Profile saved"),
                                onError: (err) => toast.error(errorMessage(err)),
                            },
                        );
                    }}
                >
                    <div className="grid gap-4 p-4 sm:grid-cols-2">
                        <Field>
                            <FieldLabel htmlFor="name">Display name</FieldLabel>
                            <Input id="name" value={form.name} onChange={set("name")} autoComplete="name" />
                            <FieldDescription>Clients see this as the sender’s name.</FieldDescription>
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="designation">Designation</FieldLabel>
                            <Input
                                id="designation"
                                value={form.designation}
                                onChange={set("designation")}
                                placeholder="Business Development Manager"
                                autoComplete="organization-title"
                            />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="phone">Phone</FieldLabel>
                            <Input
                                id="phone"
                                type="tel"
                                value={form.phone}
                                onChange={set("phone")}
                                placeholder="+91 98765 43210"
                                autoComplete="tel"
                            />
                            <FieldDescription>Used when you build a signature.</FieldDescription>
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="login-email">Sign-in email</FieldLabel>
                            <Input id="login-email" value={user.email} disabled />
                        </Field>
                    </div>
                    <div className="flex justify-end border-t bg-muted/40 px-4 py-2.5">
                        <Button type="submit" size="sm" disabled={!dirty || !form.name.trim() || update.isPending}>
                            {update.isPending && <Spinner data-icon="inline-start" />}
                            Save profile
                        </Button>
                    </div>
                </form>
            </SettingsGroup>
        </SettingsSection>
    );
}
