"use client";

import { Building2, EllipsisVertical, PenSquare } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FlatCard } from "@/components/common/flat-card";
import { ErrorState, PageHeader } from "@/components/common/page-header";
import { SearchField } from "@/components/common/search-field";
import { StageDot } from "@/components/common/stage-badge";
import { Tip } from "@/components/common/tip";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { CardHeader } from "@/components/ui/card";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useMoveStage, usePipeline } from "@/hooks/use-contacts";
import { useTeam } from "@/hooks/use-team";
import { useUrlParams } from "@/hooks/use-url-params";
import { useWorkspace } from "@/hooks/use-workspace";
import { errorMessage, type Contact, type ContactStage } from "@/lib/api";
import { STAGE_LABELS, STAGES } from "@/lib/labels";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";
import { useCompose } from "../compose/compose-provider";
import { LostReasonDialog, OwnerSelect } from "../contacts/pickers";

const lastTouch = (c: Contact) => {
    const replied = c.lastRepliedAt ?? "";
    const emailed = c.lastContactedAt ?? "";
    if (!replied && !emailed) return "Not emailed yet";
    return replied > emailed ? `Replied ${timeAgo(replied)}` : `Emailed ${timeAgo(emailed)}`;
};

function ContactCard({
    contact,
    owner,
    onDragStart,
    onDragEnd,
    onMove,
    dragging,
}: {
    contact: Contact;
    owner?: string;
    onDragStart: () => void;
    onDragEnd: () => void;
    onMove: (stage: ContactStage) => void;
    dragging: boolean;
}) {
    const compose = useCompose();
    const name = contact.name || contact.email;
    return (
        <li
            draggable
            onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", contact.id);
                e.dataTransfer.effectAllowed = "move";
                onDragStart();
            }}
            onDragEnd={onDragEnd}
            className={cn("cursor-grab active:cursor-grabbing", dragging && "opacity-40")}
        >
            <FlatCard
                className={cn(
                    "rounded-md p-2.5 shadow-xs hover:border-info/50",
                    contact.stale && "border-l-[3px] border-l-warning",
                )}
            >
                <div className="flex items-start gap-1">
                    <Link
                        href={`/contacts/${contact.id}`}
                        className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                        draggable={false}
                    >
                        {name}
                    </Link>
                    <DropdownMenu>
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    className="-mt-0.5 -mr-1 shrink-0"
                                    aria-label={`Actions for ${name}`}
                                />
                            }
                        >
                            <EllipsisVertical aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-44">
                            <DropdownMenuItem
                                disabled={contact.status !== "active"}
                                onClick={() => compose.open({ to: [contact.email] })}
                            >
                                <PenSquare aria-hidden />
                                Write an email
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuGroup>
                                <DropdownMenuLabel>Move to</DropdownMenuLabel>
                                <DropdownMenuRadioGroup
                                    value={contact.stage}
                                    onValueChange={(v) => onMove(v as ContactStage)}
                                >
                                    {STAGES.map((stage) => (
                                        <DropdownMenuRadioItem key={stage} value={stage}>
                                            {STAGE_LABELS[stage]}
                                        </DropdownMenuRadioItem>
                                    ))}
                                </DropdownMenuRadioGroup>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
                {contact.organization && (
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Building2 className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{contact.organization.name}</span>
                    </div>
                )}
                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className={cn("truncate", contact.stale && "font-medium text-warning")}>
                        {contact.stale ? `Quiet. ${lastTouch(contact)}` : lastTouch(contact)}
                    </span>
                    {owner && (
                        <Tip label={`Owner: ${owner}`}>
                            <span>
                                <UserAvatar name={owner} className="size-5 text-[0.6rem]" />
                                <span className="sr-only">Owner: {owner}</span>
                            </span>
                        </Tip>
                    )}
                </div>
                {contact.stage === "lost" && contact.lostReason && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{contact.lostReason}</p>
                )}
            </FlatCard>
        </li>
    );
}

export function PipelinePage() {
    const { get, set } = useUrlParams();
    const [dragging, setDragging] = useState<Contact | null>(null);
    const [over, setOver] = useState<ContactStage | null>(null);
    const [pendingLost, setPendingLost] = useState<Contact | null>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const q = get("q");
    const ownerId = get("owner") || null;
    const pipeline = usePipeline({ q: q || undefined, ownerId: ownerId ?? undefined });
    const moveStage = useMoveStage();
    const { data: team } = useTeam();
    const { data: workspace } = useWorkspace();
    const teamNames = new Map((team ?? []).map((m) => [m.id, m.name]));

    const move = (contact: Contact, stage: ContactStage, lostReason?: string) =>
        moveStage.mutate(
            { id: contact.id, stage, lostReason },
            {
                onSuccess: () =>
                    toast.success(`${contact.name || contact.email} moved to ${STAGE_LABELS[stage]}`, {
                        action: {
                            label: "Undo",
                            onClick: () =>
                                moveStage.mutate({
                                    id: contact.id,
                                    stage: contact.stage,
                                    lostReason: contact.lostReason || undefined,
                                }),
                        },
                    }),
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    const moveTo = (contact: Contact, stage: ContactStage) => {
        if (contact.stage === stage) return;
        if (stage === "lost") setPendingLost(contact);
        else move(contact, stage);
    };

    const nudge = (e: React.DragEvent) => {
        const el = scroller.current;
        if (!el || !dragging) return;
        const box = el.getBoundingClientRect();
        if (e.clientX > box.right - 60) el.scrollLeft += 14;
        else if (e.clientX < box.left + 60) el.scrollLeft -= 14;
    };

    return (
        <div className="flex h-[calc(var(--shell-height)-2.5rem)] min-h-96 flex-col">
            <PageHeader
                title="Pipeline"
                description={`Contacted and Replied update by themselves. A coloured edge means nothing has happened for ${workspace?.sales.staleDays ?? 14} days.`}
                actions={
                    <>
                        <SearchField
                            key={q}
                            value={q}
                            onSearch={(v) => set({ q: v || null })}
                            placeholder="Name or email"
                            label="Filter pipeline"
                            className="sm:w-52"
                        />
                        <OwnerSelect value={ownerId} onChange={(owner) => set({ owner })} allowAll />
                    </>
                }
            />

            {pipeline.isError ? (
                <ErrorState message={errorMessage(pipeline.error)} onRetry={() => void pipeline.refetch()} />
            ) : (
                <div
                    ref={scroller}
                    onDragOver={nudge}
                    className="relative -mx-1 min-h-0 flex-1 overflow-x-auto overflow-y-hidden px-1 pb-2"
                    role="group"
                    aria-label="Stages"
                    tabIndex={0}
                >
                    <div className="flex h-full min-w-max gap-2.5">
                        {pipeline.isPending &&
                            Array.from({ length: 6 }, (_, i) => (
                                <Skeleton key={i} className="h-full w-60 shrink-0 rounded-lg" />
                            ))}
                        {(pipeline.data?.stages ?? []).map(({ stage, total, contacts }) => (
                            <FlatCard
                                role="region"
                                key={stage}
                                aria-label={STAGE_LABELS[stage]}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    if (over !== stage) setOver(stage);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setOver(null);
                                    if (dragging) moveTo(dragging, stage);
                                    setDragging(null);
                                }}
                                className={cn(
                                    "h-full w-60 shrink-0 bg-muted/50",
                                    dragging && over === stage && dragging.stage !== stage && "border-info bg-selected",
                                )}
                            >
                                <CardHeader className="flex items-center gap-2 px-3 py-2">
                                    <StageDot stage={stage} />
                                    <h2 className="text-sm font-medium">{STAGE_LABELS[stage]}</h2>
                                    <span className="ml-auto text-xs text-muted-foreground tabular-nums">{total}</span>
                                </CardHeader>
                                <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-2 pb-2">
                                    {contacts.map((c) => (
                                        <ContactCard
                                            key={c.id}
                                            contact={c}
                                            owner={c.ownerId ? teamNames.get(c.ownerId) : undefined}
                                            dragging={dragging?.id === c.id}
                                            onDragStart={() => setDragging(c)}
                                            onDragEnd={() => {
                                                setDragging(null);
                                                setOver(null);
                                            }}
                                            onMove={(next) => moveTo(c, next)}
                                        />
                                    ))}
                                    {total > contacts.length && (
                                        <li className="py-1 text-center text-xs">
                                            <Link
                                                href={`/contacts?stage=${stage}${ownerId ? `&owner=${ownerId}` : ""}`}
                                                className="text-info hover:underline"
                                            >
                                                See all {total}
                                            </Link>
                                        </li>
                                    )}
                                </ul>
                            </FlatCard>
                        ))}
                    </div>
                </div>
            )}

            <LostReasonDialog
                open={pendingLost !== null}
                onCancel={() => setPendingLost(null)}
                onConfirm={(reason) => {
                    if (pendingLost) move(pendingLost, "lost", reason);
                    setPendingLost(null);
                }}
            />
        </div>
    );
}
