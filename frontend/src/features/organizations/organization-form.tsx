"use client";

import { useState } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/common/option-select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useCreateOrganization, useUpdateOrganization } from "@/hooks/use-contacts";
import { errorMessage, type Organization, type OrganizationType } from "@/lib/api";
import { options, ORG_TYPE_LABELS } from "@/lib/labels";

export function OrganizationDialog({
    organization,
    trigger,
    children,
    onSaved,
}: {
    organization?: Organization;
    trigger: React.ReactElement<Record<string, unknown>>;
    children: React.ReactNode;
    onSaved?: (organization: Organization) => void;
}) {
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={trigger}>{children}</DialogTrigger>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
                {open && (
                    <OrganizationForm
                        organization={organization}
                        onDone={(saved) => {
                            setOpen(false);
                            onSaved?.(saved);
                        }}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}

function OrganizationForm({
    organization: o,
    onDone,
}: {
    organization?: Organization;
    onDone: (organization: Organization) => void;
}) {
    const create = useCreateOrganization();
    const update = useUpdateOrganization();
    const mutation = o ? update : create;
    const [type, setType] = useState<OrganizationType>(o?.type ?? "engineering_college");
    const [form, setForm] = useState({
        name: o?.name ?? "",
        domain: o?.domain ?? "",
        website: o?.website ?? "",
        city: o?.city ?? "",
        state: o?.state ?? "",
        studentCount: o?.studentCount?.toString() ?? "",
        currentSystems: o?.currentSystems ?? "",
        notes: o?.notes ?? "",
        tags: o?.tags.join(", ") ?? "",
    });
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [k]: e.target.value }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const body = {
            ...form,
            name: form.name.trim(),
            domain:
                form.domain
                    .trim()
                    .replace(/^.*@/, "")
                    .replace(/^https?:\/\/(www\.)?/i, "")
                    .replace(/\/.*$/, "") || null,
            studentCount: form.studentCount ? Math.max(0, Math.round(Number(form.studentCount))) : null,
            tags: [
                ...new Set(
                    form.tags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                ),
            ],
            type,
        };
        if (o)
            update.mutate(
                { id: o.id, ...body },
                {
                    onSuccess: (saved) => {
                        toast.success("College saved");
                        onDone(saved);
                    },
                },
            );
        else
            create.mutate(body, {
                onSuccess: (saved) => {
                    toast.success(
                        saved.contactCount
                            ? `${saved.name} added, with ${saved.contactCount} contact${saved.contactCount === 1 ? "" : "s"} linked`
                            : `${saved.name} added`,
                    );
                    onDone(saved);
                },
            });
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <DialogHeader>
                <DialogTitle>{o ? "Edit college" : "Add a college"}</DialogTitle>
                <DialogDescription>
                    {o ? o.name : "With an email domain, everyone you email there is grouped under it."}
                </DialogDescription>
            </DialogHeader>
            {mutation.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{errorMessage(mutation.error)}</AlertDescription>
                </Alert>
            )}
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="o-name">Name</FieldLabel>
                    <Input
                        id="o-name"
                        value={form.name}
                        onChange={set("name")}
                        placeholder="XYZ Institute of Technology"
                        autoFocus
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-type">Type</FieldLabel>
                    <OptionSelect
                        id="o-type"
                        className="w-full"
                        value={type}
                        onChange={setType}
                        options={options(ORG_TYPE_LABELS)}
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-domain">Email domain</FieldLabel>
                    <Input id="o-domain" value={form.domain} onChange={set("domain")} placeholder="xyz.edu.in" />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-city">City</FieldLabel>
                    <Input id="o-city" value={form.city} onChange={set("city")} placeholder="Pune" />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-state">State</FieldLabel>
                    <Input id="o-state" value={form.state} onChange={set("state")} placeholder="Maharashtra" />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-website">Website</FieldLabel>
                    <Input
                        id="o-website"
                        value={form.website}
                        onChange={set("website")}
                        placeholder="https://xyz.edu.in"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="o-students">Students</FieldLabel>
                    <Input
                        id="o-students"
                        type="number"
                        min={0}
                        value={form.studentCount}
                        onChange={set("studentCount")}
                        placeholder="2000"
                    />
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="o-systems">Software they use today</FieldLabel>
                    <Input
                        id="o-systems"
                        value={form.currentSystems}
                        onChange={set("currentSystems")}
                        placeholder="Tally for fees, Excel for attendance"
                    />
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="o-tags">Tags</FieldLabel>
                    <Input id="o-tags" value={form.tags} onChange={set("tags")} placeholder="autonomous, hostel" />
                    <FieldDescription>Separate tags with commas.</FieldDescription>
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="o-notes">Notes</FieldLabel>
                    <Textarea id="o-notes" rows={3} value={form.notes} onChange={set("notes")} />
                </Field>
            </div>
            <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                <Button type="submit" disabled={mutation.isPending || !form.name.trim()}>
                    {mutation.isPending && <Spinner data-icon="inline-start" />}
                    {o ? "Save" : "Add college"}
                </Button>
            </DialogFooter>
        </form>
    );
}
