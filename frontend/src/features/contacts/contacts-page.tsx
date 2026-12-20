"use client";

import {
    ArrowDownUp,
    ChevronLeft,
    ChevronRight,
    Download,
    EllipsisVertical,
    Merge,
    Upload,
    UserPlus,
    UsersRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/common/icon-button";
import { OptionSelect } from "@/components/common/option-select";
import { EmptyState, ErrorState, PageHeader } from "@/components/common/page-header";
import { SearchField } from "@/components/common/search-field";
import { StageBadge } from "@/components/common/stage-badge";
import { UserAvatar } from "@/components/common/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMe } from "@/hooks/use-auth";
import { useContacts, useContactTags } from "@/hooks/use-contacts";
import { useTeam } from "@/hooks/use-team";
import { useUrlParams } from "@/hooks/use-url-params";
import {
    api,
    errorMessage,
    type ContactFilters,
    type ContactRole,
    type ContactSort,
    type ContactStage,
    type ContactStatus,
} from "@/lib/api";
import { CONTACT_ROLE_LABELS, CONTACT_STATUS_LABELS, options, STAGE_LABELS } from "@/lib/labels";
import { listTime } from "@/lib/mail-format";
import { cn } from "@/lib/utils";
import { BulkBar } from "./bulk-bar";
import { ContactDialog } from "./contact-dialog";
import { DuplicatesDialog } from "./duplicates-dialog";
import { ImportDialog } from "./import-dialog";
import { OwnerSelect } from "./pickers";

const ANY = "any";
const SORTS: { value: ContactSort; label: string }[] = [
    { value: "updated", label: "Recently changed" },
    { value: "contacted", label: "Last emailed" },
    { value: "replied", label: "Last reply" },
    { value: "name", label: "Name" },
    { value: "created", label: "Recently added" },
];

function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ContactsPage() {
    const { data: me } = useMe();
    const { get, set } = useUrlParams();
    const { data: team } = useTeam();
    const { data: tags } = useContactTags();
    const [importing, setImporting] = useState(false);
    const [merging, setMerging] = useState(false);
    const [exporting, setExporting] = useState(false);
    const teamNames = new Map((team ?? []).map((m) => [m.id, m.name]));

    const page = Math.max(1, Number(get("page")) || 1);
    const sort = SORTS.some((s) => s.value === get("sort")) ? (get("sort") as ContactSort) : "updated";
    const filters: ContactFilters = {
        q: get("q") || undefined,
        stage: get("stage") in STAGE_LABELS ? (get("stage") as ContactStage) : undefined,
        status: get("status") in CONTACT_STATUS_LABELS ? (get("status") as ContactStatus) : undefined,
        role: get("role") in CONTACT_ROLE_LABELS ? (get("role") as ContactRole) : undefined,
        tag: get("tag") || undefined,
        ownerId: get("owner") || undefined,
        stale: get("quiet") === "1" ? "true" : undefined,
    };
    const filtered = Object.values(filters).some(Boolean);
    const contacts = useContacts({ ...filters, sort, page });
    const change = (patch: Record<string, string | null>) => set({ page: null, ...patch });

    const scope = JSON.stringify(filters);
    const [selection, setSelection] = useState<{ scope: string; ids: string[] }>({ scope, ids: [] });
    const selected = selection.scope === scope ? selection.ids : [];
    const setSelected = (ids: string[]) => setSelection({ scope, ids });

    const items = contacts.data?.items ?? [];
    const pages = contacts.data ? Math.max(1, Math.ceil(contacts.data.total / contacts.data.pageSize)) : 1;
    const pageIds = items.map((c) => c.id);
    const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

    const exportCsv = async () => {
        setExporting(true);
        try {
            download(await api.contacts.export({ ...filters, sort }), "contacts.csv");
        } catch (e) {
            toast.error("Couldn’t export the contacts", { description: errorMessage(e) });
        } finally {
            setExporting(false);
        }
    };

    return (
        <>
            <PageHeader
                title="Contacts"
                actions={
                    <>
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button variant="outline" size="icon" aria-label="More contact actions" />}
                            >
                                <EllipsisVertical aria-hidden />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="min-w-52">
                                <DropdownMenuItem onClick={() => setImporting(true)}>
                                    <Upload aria-hidden />
                                    Import from CSV
                                </DropdownMenuItem>
                                {me?.role === "admin" && (
                                    <DropdownMenuItem disabled={exporting} onClick={() => void exportCsv()}>
                                        <Download aria-hidden />
                                        {filtered ? "Export these results" : "Export all to CSV"}
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => setMerging(true)}>
                                    <Merge aria-hidden />
                                    Find duplicates
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <ContactDialog trigger={<Button />}>
                            <UserPlus data-icon="inline-start" />
                            Add contact
                        </ContactDialog>
                    </>
                }
            />

            <div className="mb-3 flex flex-wrap items-center gap-2">
                <SearchField
                    key={get("q")}
                    value={get("q")}
                    onSearch={(q) => change({ q: q || null })}
                    placeholder="Name, email, phone"
                    label="Search contacts"
                />
                <OptionSelect
                    label="Stage"
                    value={filters.stage ?? ANY}
                    onChange={(v) => change({ stage: v === ANY ? null : v })}
                    options={[{ value: ANY, label: "Any stage" }, ...options(STAGE_LABELS)]}
                />
                <OwnerSelect value={filters.ownerId ?? null} allowAll onChange={(owner) => change({ owner })} />
                <OptionSelect
                    label="Role"
                    className="max-xl:hidden"
                    value={filters.role ?? ANY}
                    onChange={(v) => change({ role: v === ANY ? null : v })}
                    options={[{ value: ANY, label: "Any role" }, ...options(CONTACT_ROLE_LABELS)]}
                />
                {(tags?.length ?? 0) > 0 && (
                    <OptionSelect
                        label="Tag"
                        value={filters.tag ?? ANY}
                        onChange={(v) => change({ tag: v === ANY ? null : v })}
                        options={[
                            { value: ANY, label: "Any tag" },
                            ...(tags ?? []).map((t) => ({ value: t, label: t })),
                        ]}
                    />
                )}
                <OptionSelect
                    label="Email status"
                    className="max-lg:hidden"
                    value={filters.stale ? "quiet" : (filters.status ?? ANY)}
                    onChange={(v) =>
                        change({
                            status: v === ANY || v === "quiet" ? null : v,
                            quiet: v === "quiet" ? "1" : null,
                        })
                    }
                    options={[
                        { value: ANY, label: "Any status" },
                        { value: "quiet", label: "Gone quiet" },
                        ...options(CONTACT_STATUS_LABELS),
                    ]}
                />
                {filtered && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                            change({
                                q: null,
                                stage: null,
                                owner: null,
                                role: null,
                                tag: null,
                                status: null,
                                quiet: null,
                            })
                        }
                    >
                        Clear
                    </Button>
                )}
                <div className="ml-auto flex items-center gap-2">
                    <ArrowDownUp className="size-4 text-muted-foreground" aria-hidden />
                    <OptionSelect
                        label="Sort by"
                        value={sort}
                        onChange={(v) => change({ sort: v === "updated" ? null : v })}
                        options={SORTS}
                    />
                </div>
            </div>

            {selected.length > 0 && <BulkBar ids={selected} onDone={() => setSelected([])} />}

            {contacts.isError ? (
                <ErrorState message={errorMessage(contacts.error)} onRetry={() => void contacts.refetch()} />
            ) : contacts.isPending ? (
                <Skeleton className="h-96 rounded-lg" />
            ) : items.length === 0 ? (
                <EmptyState
                    icon={UsersRound}
                    title={filtered ? "No matching contacts" : "No contacts yet"}
                    description={
                        filtered
                            ? "Try a different search or clear the filters."
                            : "Send an email, import a CSV file, or add someone by hand."
                    }
                    action={
                        !filtered && (
                            <Button variant="outline" onClick={() => setImporting(true)}>
                                <Upload data-icon="inline-start" />
                                Import from CSV
                            </Button>
                        )
                    }
                />
            ) : (
                <div
                    className={cn(
                        "overflow-hidden rounded-lg border bg-card transition-opacity",
                        contacts.isPlaceholderData && "opacity-60",
                    )}
                >
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-9 pl-4">
                                    <Checkbox
                                        checked={allOnPage}
                                        indeterminate={!allOnPage && pageIds.some((id) => selected.includes(id))}
                                        onCheckedChange={() =>
                                            setSelected(
                                                allOnPage
                                                    ? selected.filter((id) => !pageIds.includes(id))
                                                    : [...new Set([...selected, ...pageIds])].slice(0, 200),
                                            )
                                        }
                                        aria-label="Select everyone on this page"
                                    />
                                </TableHead>
                                <TableHead>Contact</TableHead>
                                <TableHead className="hidden lg:table-cell">College</TableHead>
                                <TableHead>Stage</TableHead>
                                <TableHead className="hidden xl:table-cell">Tags</TableHead>
                                <TableHead className="hidden xl:table-cell">Owner</TableHead>
                                <TableHead className="hidden lg:table-cell">Last emailed</TableHead>
                                <TableHead className="hidden pr-4 sm:table-cell md:hidden lg:table-cell">
                                    Last reply
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.map((c) => (
                                <TableRow
                                    key={c.id}
                                    className="relative"
                                    data-state={selected.includes(c.id) ? "selected" : undefined}
                                >
                                    <TableCell className="relative z-10 pl-4">
                                        <Checkbox
                                            checked={selected.includes(c.id)}
                                            onCheckedChange={() =>
                                                setSelected(
                                                    selected.includes(c.id)
                                                        ? selected.filter((id) => id !== c.id)
                                                        : [...selected, c.id],
                                                )
                                            }
                                            aria-label={`Select ${c.name || c.email}`}
                                        />
                                    </TableCell>
                                    <TableCell className="max-w-[46vw] sm:max-w-80">
                                        <Link
                                            href={`/contacts/${c.id}`}
                                            className="flex items-center gap-2.5 after:absolute after:inset-0"
                                        >
                                            <UserAvatar name={c.name || c.email} className="size-7 max-sm:hidden" />
                                            <span className="min-w-0">
                                                <span className="block truncate font-medium">{c.name || c.email}</span>
                                                <span className="block truncate text-xs text-muted-foreground">
                                                    {[
                                                        c.designation ||
                                                            (c.role !== "other" ? CONTACT_ROLE_LABELS[c.role] : ""),
                                                        c.name ? c.email : "",
                                                    ]
                                                        .filter(Boolean)
                                                        .join(" · ")}
                                                </span>
                                            </span>
                                        </Link>
                                    </TableCell>
                                    <TableCell className="hidden max-w-56 truncate lg:table-cell">
                                        {c.organization?.name}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            <StageBadge stage={c.stage} />
                                            {c.status !== "active" && (
                                                <Badge variant="destructive">{CONTACT_STATUS_LABELS[c.status]}</Badge>
                                            )}
                                            {c.stale && c.status === "active" && (
                                                <Badge variant="outline" className="text-warning">
                                                    Quiet
                                                </Badge>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="hidden max-w-48 xl:table-cell">
                                        <span className="flex flex-wrap gap-1">
                                            {c.tags.slice(0, 2).map((t) => (
                                                <Badge key={t} variant="secondary" className="max-w-28 truncate">
                                                    {t}
                                                </Badge>
                                            ))}
                                            {c.tags.length > 2 && (
                                                <span className="text-xs text-muted-foreground">
                                                    +{c.tags.length - 2}
                                                </span>
                                            )}
                                        </span>
                                    </TableCell>
                                    <TableCell className="hidden truncate xl:table-cell">
                                        {c.ownerId ? teamNames.get(c.ownerId) : ""}
                                    </TableCell>
                                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                                        {c.lastContactedAt ? listTime(c.lastContactedAt) : "Never"}
                                    </TableCell>
                                    <TableCell className="hidden pr-4 text-muted-foreground sm:table-cell md:hidden lg:table-cell">
                                        {c.lastRepliedAt ? listTime(c.lastRepliedAt) : ""}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    <div className="flex items-center justify-between gap-2 border-t px-4 py-1.5 text-xs text-muted-foreground">
                        <span>
                            {contacts.data.total.toLocaleString("en-IN")} contact{contacts.data.total === 1 ? "" : "s"}
                        </span>
                        {pages > 1 && (
                            <div className="flex items-center gap-1">
                                Page {page} of {pages}
                                <IconButton
                                    label="Previous page"
                                    onClick={() => set({ page: page > 2 ? String(page - 1) : null })}
                                    disabled={page <= 1}
                                >
                                    <ChevronLeft aria-hidden />
                                </IconButton>
                                <IconButton
                                    label="Next page"
                                    onClick={() => set({ page: String(page + 1) })}
                                    disabled={page >= pages}
                                >
                                    <ChevronRight aria-hidden />
                                </IconButton>
                            </div>
                        )}
                    </div>
                </div>
            )}
            <ImportDialog open={importing} onOpenChange={setImporting} />
            <DuplicatesDialog open={merging} onOpenChange={setMerging} canMerge={me?.role === "admin"} />
        </>
    );
}
