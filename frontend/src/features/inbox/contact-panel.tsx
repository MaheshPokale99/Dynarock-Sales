"use client";

import { Building2, CalendarPlus, Mail, Phone, StickyNote } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { UserAvatar } from "@/components/common/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useUpdateContact } from "@/hooks/use-contacts";
import { errorMessage, type Contact, type ContactInput } from "@/lib/api";
import { CONTACT_ROLE_LABELS, CONTACT_STATUS_LABELS } from "@/lib/labels";
import { listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { NoteDialog } from "../contacts/note-dialog";
import { OwnerSelect, StageSelect } from "../contacts/pickers";
import { ReminderDialog } from "../contacts/reminder-dialog";

function Line({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
    return (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{children}</span>
        </div>
    );
}

export function ContactPanel({
    contacts,
    threadId,
    className,
}: {
    contacts: Contact[];
    threadId: string;
    className?: string;
}) {
    const update = useUpdateContact();
    const save = (id: string, body: ContactInput, done: string) =>
        update.mutate(
            { id, ...body },
            { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) },
        );

    return (
        <aside aria-label="Contacts in this conversation" className={cn("divide-y", className)}>
            {contacts.length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">No contact is linked to this conversation yet.</p>
            )}
            {contacts.map((c) => (
                <section key={c.id} className="space-y-3 p-4">
                    <div className="flex items-center gap-2.5">
                        <UserAvatar name={c.name || c.email} className="size-9" />
                        <div className="min-w-0">
                            <Link
                                href={`/contacts/${c.id}`}
                                className="block truncate text-sm font-semibold hover:underline"
                            >
                                {c.name || c.email}
                            </Link>
                            <div className="truncate text-xs text-muted-foreground">
                                {c.designation || (c.role !== "other" ? CONTACT_ROLE_LABELS[c.role] : "Contact")}
                            </div>
                        </div>
                    </div>
                    {c.status !== "active" && <Badge variant="destructive">{CONTACT_STATUS_LABELS[c.status]}</Badge>}
                    <div className="space-y-1.5">
                        <Line icon={Mail}>{c.email}</Line>
                        {c.phone && (
                            <Line icon={Phone}>
                                <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="hover:underline">
                                    {c.phone}
                                </a>
                            </Line>
                        )}
                        {c.organization && (
                            <Line icon={Building2}>
                                <Link href={`/organizations/${c.organization.id}`} className="hover:underline">
                                    {c.organization.name}
                                </Link>
                            </Line>
                        )}
                    </div>
                    <div className="space-y-2">
                        <StageSelect
                            size="sm"
                            className="w-full"
                            value={c.stage}
                            disabled={update.isPending}
                            onChange={(stage, lostReason) => save(c.id, { stage, lostReason }, "Stage updated")}
                        />
                        <OwnerSelect
                            size="sm"
                            className="w-full"
                            value={c.ownerId}
                            onChange={(ownerId) => save(c.id, { ownerId }, "Owner updated")}
                        />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        <ReminderDialog
                            contactId={c.id}
                            threadId={threadId}
                            trigger={<Button variant="outline" size="xs" />}
                        >
                            <CalendarPlus data-icon="inline-start" />
                            Remind me
                        </ReminderDialog>
                        <NoteDialog contactId={c.id} trigger={<Button variant="outline" size="xs" />}>
                            <StickyNote data-icon="inline-start" />
                            Add note
                        </NoteDialog>
                    </div>
                    {c.notes && (
                        <p className="line-clamp-6 rounded-md bg-muted/60 p-2 text-xs whitespace-pre-wrap">{c.notes}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                        {c.lastRepliedAt ? `Last reply ${listTime(c.lastRepliedAt)}` : "Hasn’t replied yet"}
                        {c.lastContactedAt ? ` · last emailed ${listTime(c.lastContactedAt)}` : ""}
                    </p>
                </section>
            ))}
        </aside>
    );
}
