"use client";

import { useRouter } from "next/navigation";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useMe } from "@/hooks/use-auth";
import { useCreateContact, useUpdateContact } from "@/hooks/use-contacts";
import { errorMessage, type Contact, type ContactInput, type ContactRole, type ContactStatus } from "@/lib/api";
import { CONTACT_ROLE_LABELS, CONTACT_STATUS_LABELS, options } from "@/lib/labels";
import { isEmail } from "@/lib/mail-format";
import { OrganizationSelect } from "./pickers";

export function ContactDialog({
    contact,
    organization,
    trigger,
    children,
}: {
    contact?: Contact;
    organization?: { id: string; name: string };
    trigger: React.ReactElement<Record<string, unknown>>;
    children: React.ReactNode;
}) {
    const [open, setOpen] = useState(false);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={trigger}>{children}</DialogTrigger>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
                {open && <ContactForm contact={contact} organization={organization} onDone={() => setOpen(false)} />}
            </DialogContent>
        </Dialog>
    );
}

function ContactForm({
    contact,
    organization,
    onDone,
}: {
    contact?: Contact;
    organization?: { id: string; name: string };
    onDone: () => void;
}) {
    const router = useRouter();
    const { data: me } = useMe();
    const create = useCreateContact();
    const update = useUpdateContact();
    const mutation = contact ? update : create;
    const college = contact?.organization ?? organization;
    const [form, setForm] = useState({
        email: contact?.email ?? "",
        name: contact?.name ?? "",
        designation: contact?.designation ?? "",
        phone: contact?.phone ?? "",
        tags: contact?.tags.join(", ") ?? "",
        notes: contact?.notes ?? "",
    });
    const [role, setRole] = useState<ContactRole>(contact?.role ?? "other");
    const [status, setStatus] = useState<ContactStatus>(contact?.status ?? "active");
    const [org, setOrg] = useState<string | null>(contact?.organizationId ?? organization?.id ?? null);
    const [touched, setTouched] = useState(false);
    const badEmail = !isEmail(form.email.trim());
    const statusLocked = contact !== undefined && contact.status !== "active" && me?.role !== "admin";

    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm((f) => ({ ...f, [k]: e.target.value }));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setTouched(true);
        if (badEmail) return;
        const body: ContactInput = {
            name: form.name.trim(),
            designation: form.designation.trim(),
            phone: form.phone.trim(),
            notes: form.notes.trim(),
            tags: [
                ...new Set(
                    form.tags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                ),
            ],
            role,
        };
        if (contact) {
            update.mutate(
                { id: contact.id, ...body, organizationId: org, ...(status !== contact.status ? { status } : {}) },
                {
                    onSuccess: () => {
                        toast.success("Contact saved");
                        onDone();
                    },
                },
            );
            return;
        }
        create.mutate(
            { ...body, email: form.email.trim(), ...(org ? { organizationId: org } : {}) },
            {
                onSuccess: (c) => {
                    onDone();
                    toast.success(`${c.name || c.email} added`, {
                        action: { label: "Open", onClick: () => router.push(`/contacts/${c.id}`) },
                    });
                },
            },
        );
    };

    return (
        <form onSubmit={submit} noValidate className="space-y-4">
            <DialogHeader>
                <DialogTitle>{contact ? "Edit contact" : "Add a contact"}</DialogTitle>
                <DialogDescription>
                    {contact
                        ? contact.email
                        : "People you email are added by themselves. Use this for someone you haven’t emailed yet."}
                </DialogDescription>
            </DialogHeader>
            {mutation.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{errorMessage(mutation.error)}</AlertDescription>
                </Alert>
            )}
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {!contact && (
                    <Field data-invalid={touched && badEmail}>
                        <FieldLabel htmlFor="c-email">Email</FieldLabel>
                        <Input
                            id="c-email"
                            type="email"
                            value={form.email}
                            onChange={set("email")}
                            onBlur={() => form.email && setTouched(true)}
                            aria-invalid={touched && badEmail}
                            placeholder="principal@college.edu.in"
                            autoFocus
                        />
                        {touched && badEmail && <FieldError>Enter a valid email address.</FieldError>}
                    </Field>
                )}
                <Field>
                    <FieldLabel htmlFor="c-name">Name</FieldLabel>
                    <Input id="c-name" value={form.name} onChange={set("name")} placeholder="Dr. Meera Rao" />
                </Field>
                <Field>
                    <FieldLabel htmlFor="c-role">Role</FieldLabel>
                    <OptionSelect
                        id="c-role"
                        className="w-full"
                        value={role}
                        onChange={setRole}
                        options={options(CONTACT_ROLE_LABELS)}
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="c-designation">Designation</FieldLabel>
                    <Input
                        id="c-designation"
                        value={form.designation}
                        onChange={set("designation")}
                        placeholder="Vice Principal (Academics)"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="c-phone">Phone</FieldLabel>
                    <Input
                        id="c-phone"
                        type="tel"
                        value={form.phone}
                        onChange={set("phone")}
                        placeholder="+91 98765 43210"
                    />
                </Field>
                <Field>
                    <FieldLabel htmlFor="c-org">College</FieldLabel>
                    <OrganizationSelect id="c-org" value={org} valueName={college?.name} onChange={setOrg} />
                    {!contact && <FieldDescription>Left empty, it’s matched by email domain.</FieldDescription>}
                </Field>
                {contact && (
                    <Field>
                        <FieldLabel htmlFor="c-status">Email status</FieldLabel>
                        <OptionSelect
                            id="c-status"
                            className="w-full"
                            value={status}
                            onChange={setStatus}
                            disabled={statusLocked}
                            options={options(CONTACT_STATUS_LABELS)}
                        />
                        {statusLocked && <FieldDescription>Only an admin can change this.</FieldDescription>}
                    </Field>
                )}
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="c-tags">Tags</FieldLabel>
                    <Input id="c-tags" value={form.tags} onChange={set("tags")} placeholder="hot lead, tier 2 city" />
                    <FieldDescription>Separate tags with commas.</FieldDescription>
                </Field>
                <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="c-notes">About them</FieldLabel>
                    <Textarea
                        id="c-notes"
                        rows={3}
                        maxLength={5000}
                        value={form.notes}
                        onChange={set("notes")}
                        placeholder="Uses Tally for fees, contract renews in March"
                    />
                </Field>
            </div>
            <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                <Button type="submit" disabled={mutation.isPending || !form.email.trim()}>
                    {mutation.isPending && <Spinner data-icon="inline-start" />}
                    {contact ? "Save" : "Add contact"}
                </Button>
            </DialogFooter>
        </form>
    );
}
