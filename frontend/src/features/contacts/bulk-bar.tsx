"use client";

import { Tag, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FlatCard } from "@/components/common/flat-card";
import { IconButton } from "@/components/common/icon-button";
import { OptionSelect } from "@/components/common/option-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { useBulkContacts } from "@/hooks/use-contacts";
import { useTeam } from "@/hooks/use-team";
import { errorMessage, type BulkContactChange, type ContactStage } from "@/lib/api";
import { options, STAGE_LABELS } from "@/lib/labels";
import { LostReasonDialog } from "./pickers";

const PICK = "pick";
const NOBODY = "nobody";

export function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
    const bulk = useBulkContacts();
    const { data: team } = useTeam();
    const [tag, setTag] = useState("");
    const [tagging, setTagging] = useState(false);
    const [askLost, setAskLost] = useState(false);

    const run = (change: BulkContactChange, what: string) =>
        bulk.mutate(
            { ids, change },
            {
                onSuccess: (r) => {
                    if (r.errors.length)
                        toast.warning(`${r.updated} updated, ${r.errors.length} couldn’t be changed`, {
                            description: r.errors[0],
                        });
                    else toast.success(`${what} for ${r.updated} contact${r.updated === 1 ? "" : "s"}`);
                    onDone();
                },
                onError: (e) => toast.error(errorMessage(e)),
            },
        );

    return (
        <FlatCard
            role="toolbar"
            aria-label="Change selected contacts"
            className="mb-3 flex-row flex-wrap items-center gap-2 border-info/40 bg-selected px-3 py-1.5"
        >
            <span className="mr-auto flex items-center gap-2 text-sm font-medium">
                {bulk.isPending && <Spinner />}
                {ids.length} selected
            </span>
            <OptionSelect
                label="Move to stage"
                size="sm"
                value={PICK}
                disabled={bulk.isPending}
                onChange={(v) => {
                    if (v === "lost") setAskLost(true);
                    else if (v !== PICK) run({ stage: v as ContactStage }, "Stage changed");
                }}
                options={[{ value: PICK, label: "Move to stage…" }, ...options(STAGE_LABELS)]}
            />
            <OptionSelect
                label="Assign to"
                size="sm"
                value={PICK}
                disabled={bulk.isPending}
                onChange={(v) => v !== PICK && run({ ownerId: v === NOBODY ? null : v }, "Owner changed")}
                options={[
                    { value: PICK, label: "Assign to…" },
                    { value: NOBODY, label: "No owner" },
                    ...(team ?? []).filter((m) => m.status === "active").map((m) => ({ value: m.id, label: m.name })),
                ]}
            />
            <Popover open={tagging} onOpenChange={setTagging}>
                <PopoverTrigger render={<Button variant="outline" size="sm" disabled={bulk.isPending} />}>
                    <Tag data-icon="inline-start" />
                    Add tag
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64">
                    <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            setTagging(false);
                            run({ addTags: [tag.trim()] }, "Tag added");
                            setTag("");
                        }}
                    >
                        <Input
                            value={tag}
                            onChange={(e) => setTag(e.target.value)}
                            maxLength={40}
                            placeholder="hot lead"
                            aria-label="Tag"
                            autoFocus
                        />
                        <Button type="submit" disabled={!tag.trim()}>
                            Add
                        </Button>
                    </form>
                </PopoverContent>
            </Popover>
            <Button
                variant="outline"
                size="sm"
                disabled={bulk.isPending}
                onClick={() => run({ status: "do_not_contact" }, "Emails blocked")}
            >
                Do not contact
            </Button>
            <IconButton label="Clear selection" onClick={onDone}>
                <X aria-hidden />
            </IconButton>
            <LostReasonDialog
                open={askLost}
                onCancel={() => setAskLost(false)}
                onConfirm={(lostReason) => {
                    setAskLost(false);
                    run({ stage: "lost", lostReason }, "Marked as lost");
                }}
            />
        </FlatCard>
    );
}
