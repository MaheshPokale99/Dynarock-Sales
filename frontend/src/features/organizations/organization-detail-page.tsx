"use client";

import { ArrowLeft, ExternalLink, Pencil, PenSquare, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { FlatCard, FlatCardHeader, RowItem } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/common/page-header";
import { StageBadge } from "@/components/common/stage-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useOrganization } from "@/hooks/use-contacts";
import { errorMessage, type Organization } from "@/lib/api";
import { CONTACT_ROLE_LABELS, ORG_TYPE_LABELS } from "@/lib/labels";
import { fullTime } from "@/lib/mail-format";
import { useCompose } from "../compose/compose-provider";
import { ContactDialog } from "../contacts/contact-dialog";
import { ConversationList } from "../contacts/conversation-list";
import { OrganizationDialog } from "./organization-form";

export function OrganizationDetailPage() {
    const { id } = useParams<{ id: string }>();
    const query = useOrganization(id);
    const compose = useCompose();
    if (query.isError) return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
    if (query.isPending) return <PageSkeleton />;
    const { organization: org, contacts, threads } = query.data;
    const reachable = contacts.filter((c) => c.status === "active");

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
                <IconButton
                    label="All colleges"
                    nativeButton={false}
                    render={<Link href="/organizations" />}
                    className="-ml-2"
                >
                    <ArrowLeft aria-hidden />
                </IconButton>
                <div className="min-w-0 flex-1 basis-60">
                    <h1 className="truncate font-heading text-xl font-semibold tracking-tight">{org.name}</h1>
                    <p className="truncate text-sm text-muted-foreground">
                        {[ORG_TYPE_LABELS[org.type], [org.city, org.state].filter(Boolean).join(", ")]
                            .filter(Boolean)
                            .join(" · ")}
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <ContactDialog organization={{ id: org.id, name: org.name }} trigger={<Button variant="outline" />}>
                        <UserPlus data-icon="inline-start" />
                        Add contact
                    </ContactDialog>
                    <Button
                        disabled={reachable.length === 0}
                        onClick={() => compose.open({ to: reachable.slice(0, 1).map((c) => c.email) })}
                    >
                        <PenSquare data-icon="inline-start" />
                        Email
                    </Button>
                </div>
            </div>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
                <Tabs defaultValue="people" className="min-w-0 max-lg:order-2">
                    <TabsList>
                        <TabsTrigger value="people">People ({contacts.length})</TabsTrigger>
                        <TabsTrigger value="conversations">Conversations ({threads.length})</TabsTrigger>
                    </TabsList>
                    <TabsContent value="people" className="pt-2">
                        {contacts.length === 0 ? (
                            <EmptyState
                                icon={Users}
                                title="No people yet"
                                description="Add the principal, IT head or anyone else you talk to here."
                            />
                        ) : (
                            <FlatCard>
                                <ul className="divide-y">
                                    {contacts.map((c) => (
                                        <li key={c.id}>
                                            <RowItem render={<Link href={`/contacts/${c.id}`} />}>
                                                <UserAvatar name={c.name || c.email} className="size-7" />
                                                <div className="min-w-0 flex-1">
                                                    <div className="truncate text-sm font-medium">
                                                        {c.name || c.email}
                                                    </div>
                                                    <div className="truncate text-xs text-muted-foreground">
                                                        {[
                                                            c.designation ||
                                                                (c.role !== "other" ? CONTACT_ROLE_LABELS[c.role] : ""),
                                                            c.email,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" · ")}
                                                    </div>
                                                </div>
                                                <StageBadge stage={c.stage} />
                                            </RowItem>
                                        </li>
                                    ))}
                                </ul>
                            </FlatCard>
                        )}
                    </TabsContent>
                    <TabsContent value="conversations" className="pt-2">
                        <ConversationList
                            threads={threads}
                            emptyText="Emails with people at this college show up here."
                        />
                    </TabsContent>
                </Tabs>
                <Details org={org} />
            </div>
        </div>
    );
}

function Details({ org }: { org: Organization }) {
    const website = /^https?:\/\//i.test(org.website) ? org.website : org.website ? `https://${org.website}` : "";
    const rows: [string, React.ReactNode][] = [
        ["Email domain", org.domain],
        [
            "Website",
            website && (
                <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-info hover:underline"
                >
                    {org.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                    <ExternalLink className="size-3" aria-hidden />
                </a>
            ),
        ],
        ["Students", org.studentCount?.toLocaleString("en-IN")],
        ["Uses today", org.currentSystems],
        ["Last emailed", org.lastContactedAt ? fullTime(org.lastContactedAt) : "Never"],
    ];
    return (
        <FlatCard role="complementary" aria-label="College details">
            <FlatCardHeader
                title="Details"
                className="py-1.5 pr-2 [.border-b]:pb-1.5"
                action={
                    <OrganizationDialog
                        organization={org}
                        trigger={<Button variant="ghost" size="icon-sm" aria-label="Edit college" />}
                    >
                        <Pencil aria-hidden />
                    </OrganizationDialog>
                }
            />
            <CardContent className="space-y-3 py-4">
                <dl className="space-y-2 text-sm">
                    {rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{label}</dt>
                                <dd className="wrap-anywhere">{value}</dd>
                            </div>
                        ))}
                </dl>
                {org.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {org.tags.map((t) => (
                            <Badge key={t} variant="secondary">
                                {t}
                            </Badge>
                        ))}
                    </div>
                )}
                {org.notes && (
                    <p className="rounded-md bg-muted/60 px-2.5 py-2 text-sm whitespace-pre-wrap">{org.notes}</p>
                )}
            </CardContent>
        </FlatCard>
    );
}
