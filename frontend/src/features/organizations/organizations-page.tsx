"use client";

import { Building2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FlatCard } from "@/components/common/flat-card";
import { OptionSelect } from "@/components/common/option-select";
import { EmptyState, ErrorState, PageHeader } from "@/components/common/page-header";
import { SearchField } from "@/components/common/search-field";
import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useOrganizations } from "@/hooks/use-contacts";
import { useUrlParams } from "@/hooks/use-url-params";
import { errorMessage, type Organization, type OrganizationType } from "@/lib/api";
import { options, ORG_TYPE_LABELS } from "@/lib/labels";
import { listTime } from "@/lib/mail-format";
import { OrganizationDialog } from "./organization-form";

const ANY = "any";
const STEP = 100;
const SORTS = [
    { value: "name", label: "Name" },
    { value: "recent", label: "Last emailed" },
    { value: "contacts", label: "Most contacts" },
    { value: "students", label: "Most students" },
] as const;

const COMPARE: Record<string, (a: Organization, b: Organization) => number> = {
    name: () => 0,
    recent: (a, b) => (b.lastContactedAt ?? "").localeCompare(a.lastContactedAt ?? ""),
    contacts: (a, b) => b.contactCount - a.contactCount,
    students: (a, b) => (b.studentCount ?? -1) - (a.studentCount ?? -1),
};

export function OrganizationsPage() {
    const router = useRouter();
    const { get, set } = useUrlParams();
    const [visible, setVisible] = useState(STEP);
    const q = get("q");
    const type = get("type") in ORG_TYPE_LABELS ? (get("type") as OrganizationType) : undefined;
    const sort = get("sort") in COMPARE ? get("sort") : "name";
    const orgs = useOrganizations({ q: q || undefined, type });
    const rows = [...(orgs.data ?? [])].sort(COMPARE[sort]);
    const filtered = Boolean(q || type);

    const add = (
        <OrganizationDialog trigger={<Button />} onSaved={(o) => router.push(`/organizations/${o.id}`)}>
            <Plus data-icon="inline-start" />
            Add college
        </OrganizationDialog>
    );

    return (
        <>
            <PageHeader title="Colleges" actions={add} />
            <div className="mb-3 flex flex-wrap items-center gap-2">
                <SearchField
                    key={q}
                    value={q}
                    onSearch={(v) => set({ q: v || null })}
                    placeholder="Name, domain or city"
                    label="Search colleges"
                />
                <OptionSelect
                    label="Type"
                    value={type ?? ANY}
                    onChange={(v) => set({ type: v === ANY ? null : v })}
                    options={[{ value: ANY, label: "Any type" }, ...options(ORG_TYPE_LABELS)]}
                />
                <OptionSelect
                    label="Sort by"
                    className="sm:ml-auto"
                    value={sort}
                    onChange={(v) => set({ sort: v === "name" ? null : v })}
                    options={SORTS}
                />
            </div>

            {orgs.isError ? (
                <ErrorState message={errorMessage(orgs.error)} onRetry={() => void orgs.refetch()} />
            ) : orgs.isPending ? (
                <Skeleton className="h-96 rounded-lg" />
            ) : rows.length === 0 ? (
                <EmptyState
                    icon={Building2}
                    title={filtered ? "No matching colleges" : "No colleges yet"}
                    description={
                        filtered
                            ? "Try another search."
                            : "Add the colleges you’re selling to. Contacts with the same email domain join them by themselves."
                    }
                />
            ) : (
                <FlatCard>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="pl-4">College</TableHead>
                                <TableHead className="hidden lg:table-cell">Type</TableHead>
                                <TableHead className="hidden sm:table-cell">City</TableHead>
                                <TableHead className="hidden text-right md:table-cell">Students</TableHead>
                                <TableHead className="text-right">Contacts</TableHead>
                                <TableHead className="hidden pr-4 text-right sm:table-cell">Last emailed</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.slice(0, visible).map((o) => (
                                <TableRow key={o.id} className="relative">
                                    <TableCell className="max-w-[55vw] pl-4 sm:max-w-96">
                                        <Link href={`/organizations/${o.id}`} className="after:absolute after:inset-0">
                                            <div className="truncate font-medium">{o.name}</div>
                                            <div className="truncate text-xs text-muted-foreground">{o.domain}</div>
                                        </Link>
                                    </TableCell>
                                    <TableCell className="hidden lg:table-cell">{ORG_TYPE_LABELS[o.type]}</TableCell>
                                    <TableCell className="hidden sm:table-cell">
                                        {[o.city, o.state].filter(Boolean).join(", ")}
                                    </TableCell>
                                    <TableCell className="hidden text-right tabular-nums md:table-cell">
                                        {o.studentCount?.toLocaleString("en-IN")}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">{o.contactCount}</TableCell>
                                    <TableCell className="hidden pr-4 text-right text-muted-foreground sm:table-cell">
                                        {o.lastContactedAt ? listTime(o.lastContactedAt) : "Never"}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                    <CardFooter className="justify-between bg-transparent px-4 py-1.5 text-xs text-muted-foreground">
                        {rows.length} college{rows.length === 1 ? "" : "s"}
                        {rows.length > visible && (
                            <Button variant="ghost" size="xs" onClick={() => setVisible((v) => v + STEP)}>
                                Show more
                            </Button>
                        )}
                    </CardFooter>
                </FlatCard>
            )}
        </>
    );
}
