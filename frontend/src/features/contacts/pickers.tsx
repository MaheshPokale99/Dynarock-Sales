"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { OptionSelect } from "@/components/common/option-select";
import { StageDot } from "@/components/common/stage-badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useOrganizations } from "@/hooks/use-contacts";
import { useDebounced } from "@/hooks/use-debounced";
import { useTeam } from "@/hooks/use-team";
import type { ContactStage } from "@/lib/api";
import { STAGE_LABELS, STAGES } from "@/lib/labels";
import { cn } from "@/lib/utils";

const NONE = "__none__";

export function StageSelect({
    value,
    onChange,
    disabled,
    size = "default",
    className,
}: {
    value: ContactStage;
    onChange: (stage: ContactStage, lostReason?: string) => void;
    disabled?: boolean;
    size?: "sm" | "default";
    className?: string;
}) {
    const [askLost, setAskLost] = useState(false);
    return (
        <>
            <Select
                value={value}
                onValueChange={(v) => (v === "lost" ? setAskLost(true) : onChange(v as ContactStage))}
                items={STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] }))}
                disabled={disabled}
            >
                <SelectTrigger size={size} className={cn("min-w-36", className)} aria-label="Stage">
                    <span className="flex min-w-0 items-center gap-2">
                        <StageDot stage={value} />
                        <SelectValue />
                    </span>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                    {STAGES.map((s) => (
                        <SelectItem key={s} value={s}>
                            <StageDot stage={s} />
                            {STAGE_LABELS[s]}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <LostReasonDialog
                open={askLost}
                onCancel={() => setAskLost(false)}
                onConfirm={(reason) => {
                    setAskLost(false);
                    onChange("lost", reason);
                }}
            />
        </>
    );
}

const REASONS = [
    "Chose another vendor",
    "No budget this year",
    "Not the right time",
    "No answer after follow-ups",
    "Doesn’t need it",
];

export function LostReasonDialog({
    open,
    onCancel,
    onConfirm,
}: {
    open: boolean;
    onCancel: () => void;
    onConfirm: (reason: string) => void;
}) {
    const [reason, setReason] = useState("");
    return (
        <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-md">
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (reason.trim()) onConfirm(reason.trim());
                        setReason("");
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>Why was this lost?</DialogTitle>
                        <DialogDescription>It shows on the contact and in the activity log.</DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-wrap gap-1.5">
                        {REASONS.map((r) => (
                            <Button
                                key={r}
                                type="button"
                                size="xs"
                                variant={reason === r ? "default" : "outline"}
                                onClick={() => setReason(r)}
                            >
                                {r}
                            </Button>
                        ))}
                    </div>
                    <Field>
                        <FieldLabel htmlFor="lost-reason">Reason</FieldLabel>
                        <Textarea
                            id="lost-reason"
                            rows={2}
                            maxLength={500}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="Signed with another ERP until 2028"
                        />
                    </Field>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                        <Button type="submit" variant="destructive" disabled={!reason.trim()}>
                            Mark as lost
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export function OwnerSelect({
    value,
    onChange,
    allowAll,
    size = "default",
    className,
}: {
    value: string | null;
    onChange: (id: string | null) => void;
    allowAll?: boolean;
    size?: "sm" | "default";
    className?: string;
}) {
    const { data: team } = useTeam();
    const members = (team ?? []).filter((m) => m.status !== "disabled" || m.id === value);
    return (
        <OptionSelect
            label="Owner"
            size={size}
            className={cn("min-w-32", className)}
            value={value ?? NONE}
            onChange={(v) => onChange(v === NONE ? null : v)}
            options={[
                { value: NONE, label: allowAll ? "Any owner" : "No owner" },
                ...members.map((m) => ({ value: m.id, label: m.name })),
            ]}
        />
    );
}

export function OrganizationSelect({
    value,
    valueName,
    onChange,
    id,
}: {
    value: string | null;
    valueName?: string;
    onChange: (id: string | null) => void;
    id?: string;
}) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [name, setName] = useState(valueName ?? "");
    const q = useDebounced(search.trim(), 200);
    const { data: orgs, isFetching } = useOrganizations({ q: q || undefined });
    const label = value ? name || orgs?.find((o) => o.id === value)?.name || "Selected college" : "No college";

    const pick = (next: string | null, nextName: string) => {
        onChange(next);
        setName(nextName);
        setOpen(false);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        className="w-full justify-between bg-input-background font-normal"
                        aria-label={`College: ${label}`}
                    />
                }
            >
                <span className="truncate">{label}</span>
                <ChevronsUpDown className="text-muted-foreground" aria-hidden />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-0">
                <Command shouldFilter={false}>
                    <CommandInput value={search} onValueChange={setSearch} placeholder="Search colleges" />
                    <CommandList className="max-h-64">
                        {!isFetching && <CommandEmpty>No college found</CommandEmpty>}
                        {!search && (
                            <CommandItem value={NONE} onSelect={() => pick(null, "")}>
                                No college
                                {!value && <Check className="ml-auto" aria-hidden />}
                            </CommandItem>
                        )}
                        {(orgs ?? []).slice(0, 50).map((o) => (
                            <CommandItem key={o.id} value={o.id} onSelect={() => pick(o.id, o.name)}>
                                <span className="min-w-0 truncate">
                                    {o.name}
                                    {o.city && <span className="text-muted-foreground"> · {o.city}</span>}
                                </span>
                                {value === o.id && <Check className="ml-auto" aria-hidden />}
                            </CommandItem>
                        ))}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
