"use client";

import {
    ArrowLeft,
    Ban,
    Building2,
    CalendarPlus,
    Check,
    Mail,
    Pencil,
    PenSquare,
    Phone,
    StickyNote,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/common/confirm-delete";
import { FlatCard, FlatCardHeader } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { ErrorState, PageSkeleton } from "@/components/common/page-header";
import { UserAvatar } from "@/components/common/user-avatar";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMe } from "@/hooks/use-auth";
import { useContact, useDeleteContact, useUpdateContact } from "@/hooks/use-contacts";
import { useReminders, useUpdateReminder } from "@/hooks/use-reminders";
import { useTeam } from "@/hooks/use-team";
import { errorMessage, type Contact, type ContactInput } from "@/lib/api";
import { whenLabel } from "@/lib/datetime";
import { CONTACT_ROLE_LABELS, CONTACT_STATUS_LABELS } from "@/lib/labels";
import { fullTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { useCompose } from "../compose/compose-provider";
import { ContactDialog } from "./contact-dialog";
import { ConversationList } from "./conversation-list";
import { NoteDialog } from "./note-dialog";
import { OwnerSelect, StageSelect } from "./pickers";
import { ReminderDialog } from "./reminder-dialog";
import { Timeline } from "./timeline";

export function ContactDetailPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const query = useContact(id);
    const update = useUpdateContact();
    const remove = useDeleteContact();
    const compose = useCompose();
    const { data: me } = useMe();
    const { data: team } = useTeam();
    const teamNames = useMemo(() => new Map((team ?? []).map((m) => [m.id, m.name])), [team]);

    if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
    if (query.isPending) return <PageSkeleton />;
    const { contact, threads, activities } = query.data;
    const name = contact.name || contact.email;

    const save = (body: ContactInput, done: string) =>
        update.mutate(
            { id: contact.id, ...body },
            { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorMessage(e)) },
        );

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
                <IconButton
                    label="All contacts"
                    nativeButton={false}
                    render={<Link href="/contacts" />}
                    className="-ml-2"
                >
                    <ArrowLeft aria-hidden />
                </IconButton>
                <UserAvatar name={name} className="size-10" />
                <div className="min-w-0 flex-1 basis-52">
                    <h1 className="truncate font-heading text-xl font-semibold tracking-tight">{name}</h1>
                    <p className="truncate text-sm text-muted-foreground">
                        {[
                            contact.designation || (contact.role !== "other" ? CONTACT_ROLE_LABELS[contact.role] : ""),
                            contact.organization?.name,
                        ]
                            .filter(Boolean)
                            .join(", ") || contact.email}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <ReminderDialog contactId={contact.id} trigger={<Button variant="outline" />}>
                        <CalendarPlus data-icon="inline-start" />
                        Remind me
                    </ReminderDialog>
                    <NoteDialog contactId={contact.id} trigger={<Button variant="outline" />}>
                        <StickyNote data-icon="inline-start" />
                        Add note
                    </NoteDialog>
                    <Button
                        onClick={() => compose.open({ to: [contact.email] })}
                        disabled={contact.status !== "active"}
                    >
                        <PenSquare data-icon="inline-start" />
                        Email
                    </Button>
                </div>
            </div>

            {contact.status !== "active" && (
                <Alert variant="destructive">
                    <Ban aria-hidden />
                    <AlertTitle>{CONTACT_STATUS_LABELS[contact.status]}</AlertTitle>
                    <AlertDescription>
                        Emails to this person are blocked.{" "}
                        {me?.role === "admin"
                            ? "Edit the contact to change the status if that’s wrong."
                            : "Ask an admin if that’s wrong."}
                    </AlertDescription>
                </Alert>
            )}

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
                <Tabs defaultValue="conversations" className="min-w-0 max-lg:order-2">
                    <TabsList>
                        <TabsTrigger value="conversations">Conversations ({threads.length})</TabsTrigger>
                        <TabsTrigger value="timeline">Timeline</TabsTrigger>
                    </TabsList>
                    <TabsContent value="conversations" className="pt-2">
                        <ConversationList threads={threads} emptyText="Emails with this person will show up here." />
                    </TabsContent>
                    <TabsContent value="timeline" className="pt-2">
                        <Timeline activities={activities} teamNames={teamNames} />
                    </TabsContent>
                </Tabs>

                <aside className="space-y-4" aria-label="Contact details">
                    <FlatCard>
                        <FlatCardHeader
                            title="Details"
                            className="py-1.5 pr-2 [.border-b]:pb-1.5"
                            action={
                                <div className="flex items-center">
                                    <ContactDialog
                                        contact={contact}
                                        trigger={<Button variant="ghost" size="icon-sm" aria-label="Edit contact" />}
                                    >
                                        <Pencil aria-hidden />
                                    </ContactDialog>
                                    {me?.role === "admin" && threads.length === 0 && (
                                        <ConfirmDelete
                                            name={name}
                                            what="contact"
                                            onConfirm={() =>
                                                remove.mutate(contact.id, {
                                                    onSuccess: () => {
                                                        toast.success(`${name} deleted`);
                                                        router.replace("/contacts");
                                                    },
                                                    onError: (e) => toast.error(errorMessage(e)),
                                                })
                                            }
                                        />
                                    )}
                                </div>
                            }
                        />
                        <CardContent className="space-y-3 py-4">
                            <div className="grid grid-cols-2 gap-2">
                                <StageSelect
                                    className="w-full min-w-0"
                                    value={contact.stage}
                                    onChange={(stage, lostReason) => save({ stage, lostReason }, "Stage updated")}
                                    disabled={update.isPending}
                                />
                                <OwnerSelect
                                    className="w-full min-w-0"
                                    value={contact.ownerId}
                                    onChange={(ownerId) => save({ ownerId }, "Owner updated")}
                                />
                            </div>
                            {contact.stage === "lost" && contact.lostReason && (
                                <p className="text-xs text-muted-foreground">Lost: {contact.lostReason}</p>
                            )}
                            <Facts contact={contact} />
                        </CardContent>
                    </FlatCard>
                    <ContactReminders contactId={contact.id} />
                </aside>
            </div>
        </div>
    );
}

function Facts({ contact }: { contact: Contact }) {
    return (
        <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 wrap-anywhere">{contact.email}</span>
            </div>
            {contact.phone && (
                <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:underline">
                    <Phone className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    {contact.phone}
                </a>
            )}
            {contact.organization && (
                <Link
                    href={`/organizations/${contact.organization.id}`}
                    className="flex items-center gap-2 hover:underline"
                >
                    <Building2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 truncate">{contact.organization.name}</span>
                </Link>
            )}
            {contact.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                    {contact.tags.map((t) => (
                        <Badge
                            key={t}
                            variant="secondary"
                            render={<Link href={`/contacts?tag=${encodeURIComponent(t)}`} />}
                        >
                            {t}
                        </Badge>
                    ))}
                </div>
            )}
            {contact.notes && (
                <p className="rounded-md bg-muted/60 px-2.5 py-2 text-sm whitespace-pre-wrap">{contact.notes}</p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t pt-2 text-xs">
                <dt className="text-muted-foreground">Last emailed</dt>
                <dd className="text-right">{contact.lastContactedAt ? fullTime(contact.lastContactedAt) : "Never"}</dd>
                <dt className="text-muted-foreground">Last reply</dt>
                <dd className="text-right">{contact.lastRepliedAt ? fullTime(contact.lastRepliedAt) : "None yet"}</dd>
                <dt className="text-muted-foreground">Added</dt>
                <dd className="text-right">{fullTime(contact.createdAt)}</dd>
            </dl>
        </div>
    );
}

function ContactReminders({ contactId }: { contactId: string }) {
    const { data } = useReminders({ contactId, scope: "all", done: "false" });
    const update = useUpdateReminder();
    if (!data?.length) return null;
    return (
        <FlatCard>
            <FlatCardHeader title="Reminders" />
            <ul className="divide-y">
                {data.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 py-2 pr-2 pl-4">
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-sm">{r.title}</div>
                            <div className={cn("text-xs text-muted-foreground", r.overdue && "text-destructive")}>
                                {r.overdue ? "Overdue, " : ""}
                                {whenLabel(r.dueAt)}
                            </div>
                        </div>
                        <IconButton
                            label="Mark as done"
                            onClick={() =>
                                update.mutate(
                                    { id: r.id, done: true },
                                    {
                                        onSuccess: () => toast.success("Reminder done"),
                                        onError: (e) => toast.error(errorMessage(e)),
                                    },
                                )
                            }
                        >
                            <Check aria-hidden />
                        </IconButton>
                    </li>
                ))}
            </ul>
        </FlatCard>
    );
}
