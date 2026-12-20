"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ImageUp, Monitor, Moon, Smartphone, Sun, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FlatCard } from "@/components/common/flat-card";
import { OptionSelect } from "@/components/common/option-select";
import { ErrorState } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDebounced } from "@/hooks/use-debounced";
import { useUpdateWorkspace, useWorkspace, useWorkspaceLogo } from "@/hooks/use-workspace";
import { api, errorMessage, type EmailFormat, type Workspace, type WorkspacePatch } from "@/lib/api";
import { EmailFrame } from "../compose/email-preview";
import { imageDataUrl } from "./image-file";
import { SettingsGroup, SettingsSection } from "./setting-row";

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);
const isUrl = (v: string) => /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v);

const initial = (w: Workspace) => ({
    name: w.company.name,
    tagline: w.company.tagline,
    websiteUrl: w.company.websiteUrl,
    phone: w.company.phone,
    address: w.company.address,
    color: w.brand.color,
    logoHeight: String(w.brand.logoHeight),
    defaultFormat: w.email.defaultFormat,
    demoUrl: w.email.demoUrl ?? "",
    demoLabel: w.email.demoLabel,
    footerNote: w.email.footerNote,
    senderSuffix: w.email.senderSuffix,
});

type Form = ReturnType<typeof initial>;

const toPatch = (f: Form): WorkspacePatch => ({
    company: {
        name: f.name.trim(),
        tagline: f.tagline.trim(),
        websiteUrl: f.websiteUrl.trim(),
        phone: f.phone.trim(),
        address: f.address.trim(),
    },
    brand: { color: f.color, logoHeight: Math.min(64, Math.max(20, Math.round(Number(f.logoHeight)) || 32)) },
    email: {
        defaultFormat: f.defaultFormat,
        demoUrl: f.demoUrl.trim() || null,
        demoLabel: f.demoLabel.trim(),
        footerNote: f.footerNote.trim(),
        senderSuffix: f.senderSuffix.trim(),
    },
});

export function BrandingSection() {
    const workspace = useWorkspace();
    return (
        <SettingsSection
            title="Company and branding"
            description="What clients see in every email the team sends. The preview is built by the server with the same code that sends mail."
        >
            {workspace.isError ? (
                <ErrorState message={errorMessage(workspace.error)} onRetry={() => void workspace.refetch()} />
            ) : workspace.isPending ? (
                <Skeleton className="h-96 rounded-lg" />
            ) : (
                <BrandingForm key={workspace.data.updatedAt ?? "new"} workspace={workspace.data} />
            )}
        </SettingsSection>
    );
}

function BrandingForm({ workspace }: { workspace: Workspace }) {
    const update = useUpdateWorkspace();
    const [form, setForm] = useState(() => initial(workspace));
    const set =
        (key: Exclude<keyof Form, "defaultFormat">) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setForm((f) => ({ ...f, [key]: e.target.value }));
    const dirty = JSON.stringify(form) !== JSON.stringify(initial(workspace));
    const errors = {
        name: form.name.trim() ? "" : "Enter the company name.",
        color: isHex(form.color) ? "" : "Use a hex colour like #06294f.",
        websiteUrl: isUrl(form.websiteUrl.trim()) ? "" : "Start with https://",
        demoUrl: !form.demoUrl.trim() || isUrl(form.demoUrl.trim()) ? "" : "Start with https://",
        demoLabel: form.demoLabel.trim() ? "" : "Enter the button text.",
    };
    const invalid = Object.values(errors).some(Boolean);

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        update.mutate(toPatch(form), {
            onSuccess: () => toast.success("Branding saved. New emails use it from now on."),
            onError: (err) => toast.error(errorMessage(err)),
        });
    };

    return (
        <form onSubmit={save} className="space-y-4" noValidate>
            <SettingsGroup title="Company">
                <div className="grid gap-4 p-4 sm:grid-cols-2">
                    <Text
                        id="b-name"
                        label="Company name"
                        value={form.name}
                        onChange={set("name")}
                        error={errors.name}
                    />
                    <Text
                        id="b-tagline"
                        label="Tagline"
                        value={form.tagline}
                        onChange={set("tagline")}
                        hint="One line under the logo in branded emails."
                    />
                    <Text
                        id="b-site"
                        label="Website"
                        value={form.websiteUrl}
                        onChange={set("websiteUrl")}
                        error={errors.websiteUrl}
                    />
                    <Text id="b-phone" label="Phone" value={form.phone} onChange={set("phone")} />
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor="b-address">Address</FieldLabel>
                        <Input id="b-address" value={form.address} onChange={set("address")} />
                        <FieldDescription>
                            Shown in the footer. A postal address helps marketing emails stay out of spam.
                        </FieldDescription>
                    </Field>
                </div>
            </SettingsGroup>
            <SettingsGroup title="Email design">
                <LogoRow workspace={workspace} dirty={dirty} />
                <div className="grid gap-4 p-4 sm:grid-cols-2">
                    <Field data-invalid={Boolean(errors.color)}>
                        <FieldLabel htmlFor="b-color">Brand colour</FieldLabel>
                        <div className="flex gap-2">
                            <Input
                                type="color"
                                aria-label="Pick the brand colour"
                                value={isHex(form.color) ? form.color : "#06294f"}
                                onChange={set("color")}
                                className="w-10 shrink-0 cursor-pointer p-0.5"
                            />
                            <Input id="b-color" value={form.color} onChange={set("color")} maxLength={7} />
                        </div>
                        {errors.color ? (
                            <FieldError>{errors.color}</FieldError>
                        ) : (
                            <FieldDescription>Used for the header line, links and the demo button.</FieldDescription>
                        )}
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="b-logo-height">Logo height (pixels)</FieldLabel>
                        <Input
                            id="b-logo-height"
                            type="number"
                            min={20}
                            max={64}
                            value={form.logoHeight}
                            onChange={set("logoHeight")}
                        />
                        <FieldDescription>Between 20 and 64. Around 32 suits most logos.</FieldDescription>
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="b-format">Default layout for new emails</FieldLabel>
                        <OptionSelect<EmailFormat>
                            id="b-format"
                            className="w-full"
                            value={form.defaultFormat}
                            onChange={(defaultFormat) => setForm((f) => ({ ...f, defaultFormat }))}
                            options={[
                                { value: "branded", label: "Branded" },
                                { value: "simple", label: "Simple" },
                            ]}
                        />
                        <FieldDescription>
                            People can choose their own default and change it per email.
                        </FieldDescription>
                    </Field>
                    <Text
                        id="b-suffix"
                        label="After the sender’s name"
                        value={form.senderSuffix}
                        onChange={set("senderSuffix")}
                        placeholder="Dynarock"
                        hint={`Clients see “Asha Rao${form.senderSuffix.trim() ? ` (${form.senderSuffix.trim()})` : ""}”.`}
                    />
                    <Text
                        id="b-demo-label"
                        label="Demo button text"
                        value={form.demoLabel}
                        onChange={set("demoLabel")}
                        error={errors.demoLabel}
                    />
                    <Text
                        id="b-demo-url"
                        label="Demo booking link"
                        value={form.demoUrl}
                        onChange={set("demoUrl")}
                        placeholder="https://"
                        error={errors.demoUrl}
                        hint="Empty hides the button."
                    />
                    <Field className="sm:col-span-2">
                        <FieldLabel htmlFor="b-footer">Footer note</FieldLabel>
                        <Textarea
                            id="b-footer"
                            rows={2}
                            maxLength={300}
                            value={form.footerNote}
                            onChange={set("footerNote")}
                        />
                    </Field>
                </div>
            </SettingsGroup>
            <FlatCard className="sticky bottom-0 z-10 flex-row items-center justify-end gap-2 bg-card/95 px-4 py-2.5 backdrop-blur">
                <span className="mr-auto text-sm text-muted-foreground">
                    {dirty ? "You have unsaved changes" : "All changes saved"}
                </span>
                {dirty && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm(initial(workspace))}>
                        Discard
                    </Button>
                )}
                <Button type="submit" size="sm" disabled={!dirty || invalid || update.isPending}>
                    {update.isPending && <Spinner data-icon="inline-start" />}
                    Save branding
                </Button>
            </FlatCard>
            <BrandPreview patch={invalid ? null : toPatch(form)} version={workspace.brand.logoUrl ?? ""} />
        </form>
    );
}

function Text({
    id,
    label,
    error,
    hint,
    ...props
}: {
    id: string;
    label: string;
    error?: string;
    hint?: string;
} & Pick<React.ComponentProps<typeof Input>, "value" | "onChange" | "placeholder">) {
    return (
        <Field data-invalid={Boolean(error)}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Input id={id} aria-invalid={Boolean(error)} {...props} />
            {error ? <FieldError>{error}</FieldError> : hint ? <FieldDescription>{hint}</FieldDescription> : null}
        </Field>
    );
}

function LogoRow({ workspace, dirty }: { workspace: Workspace; dirty: boolean }) {
    const logo = useWorkspaceLogo();
    const picker = useRef<HTMLInputElement>(null);
    const save = (dataUrl: string | null) =>
        logo.mutate(dataUrl, {
            onSuccess: () => toast.success(dataUrl ? "Logo updated" : "Logo removed"),
            onError: (e) => toast.error(errorMessage(e)),
        });

    return (
        <div className="flex flex-wrap items-center gap-4 px-4 py-3">
            <div className="flex h-14 w-44 items-center justify-center rounded-md border bg-white p-2">
                {workspace.brand.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={workspace.brand.logoUrl}
                        alt={`${workspace.company.name} logo`}
                        className="max-h-full max-w-full object-contain"
                    />
                ) : (
                    <span className="text-xs text-slate-500">No logo, the name is shown</span>
                )}
            </div>
            <div className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">
                PNG or JPEG on a white or transparent background.
                {dirty && " Save your other changes before replacing the logo."}
            </div>
            <Input
                ref={picker}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                aria-label="Choose a logo"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    imageDataUrl(file, { maxWidth: 480, maxHeight: 160, type: "image/png" })
                        .then(save)
                        .catch((err: unknown) => toast.error(errorMessage(err)));
                }}
            />
            <div className="flex gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => picker.current?.click()}
                    disabled={logo.isPending || dirty}
                >
                    {logo.isPending ? <Spinner data-icon="inline-start" /> : <ImageUp data-icon="inline-start" />}
                    Upload logo
                </Button>
                {workspace.brand.logoUploaded && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => save(null)}
                        disabled={logo.isPending || dirty}
                    >
                        <Trash2 data-icon="inline-start" />
                        Remove
                    </Button>
                )}
            </div>
        </div>
    );
}

function BrandPreview({ patch, version }: { patch: WorkspacePatch | null; version: string }) {
    const [format, setFormat] = useState<EmailFormat>("branded");
    const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
    const [dark, setDark] = useState(false);
    const body = useDebounced(JSON.stringify(patch), 500);
    const preview = useQuery({
        queryKey: ["brand-preview", body, version],
        queryFn: () => api.workspace.preview(JSON.parse(body) as WorkspacePatch),
        enabled: body !== "null",
        placeholderData: keepPreviousData,
        gcTime: 30_000,
    });

    return (
        <SettingsGroup title="Preview" description="A sample email with your own signature, including unsaved changes.">
            <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <ToggleGroup
                    value={[format]}
                    onValueChange={(v) => v[0] && setFormat(v[0] as EmailFormat)}
                    variant="outline"
                    size="sm"
                    aria-label="Layout"
                >
                    <ToggleGroupItem value="branded">Branded</ToggleGroupItem>
                    <ToggleGroupItem value="simple">Simple</ToggleGroupItem>
                </ToggleGroup>
                <ToggleGroup
                    value={[device]}
                    onValueChange={(v) => v[0] && setDevice(v[0] as "desktop" | "mobile")}
                    variant="outline"
                    size="sm"
                    aria-label="Device"
                >
                    <ToggleGroupItem value="desktop">
                        <Monitor aria-hidden />
                        Desktop
                    </ToggleGroupItem>
                    <ToggleGroupItem value="mobile">
                        <Smartphone aria-hidden />
                        Mobile
                    </ToggleGroupItem>
                </ToggleGroup>
                <Toggle size="sm" variant="outline" pressed={dark} onPressedChange={setDark}>
                    {dark ? <Moon aria-hidden /> : <Sun aria-hidden />}
                    {dark ? "Dark mail app" : "Light mail app"}
                </Toggle>
                {preview.isFetching && <Spinner className="ml-auto" />}
            </div>
            {preview.isError ? (
                <p className="p-4 text-sm text-destructive">{errorMessage(preview.error)}</p>
            ) : preview.data ? (
                <EmailFrame html={preview.data[format]} device={device} dark={dark} className="h-[34rem]" />
            ) : (
                <Skeleton className="h-[34rem] rounded-none" />
            )}
        </SettingsGroup>
    );
}
