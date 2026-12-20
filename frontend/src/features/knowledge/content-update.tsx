"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useMe } from "@/hooks/use-auth";
import { useApplyContentUpdates, useContentUpdates } from "@/hooks/use-content";
import { errorMessage, type ContentUpdates } from "@/lib/api";

type Changes = NonNullable<ContentUpdates["changes"]>;

const GROUPS: { key: keyof Changes; label: string }[] = [
    { key: "facts", label: "Facts for the AI" },
    { key: "templates", label: "Email templates" },
    { key: "plans", label: "Follow-up plans" },
];

function Names({ label, names }: { label: string; names: string[] }) {
    if (names.length === 0) return null;
    return (
        <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
                {label} ({names.length}):
            </span>{" "}
            {names.join(", ")}
        </p>
    );
}

export function ContentUpdate() {
    const { data: me } = useMe();
    const updates = useContentUpdates(me?.role === "admin");
    const apply = useApplyContentUpdates();
    const [open, setOpen] = useState(false);
    const changes = updates.data?.changes;
    if (!updates.data?.available || !changes) return null;

    const groups = GROUPS.filter(({ key }) => Object.values(changes[key]).some((names) => names.length > 0));
    const update = () =>
        apply.mutate(undefined, {
            onSuccess: () => {
                setOpen(false);
                toast.success("Updated. The AI uses the new facts from the next email.");
            },
            onError: (e) => toast.error(errorMessage(e)),
        });

    return (
        <>
            <Alert className="mb-4">
                <RefreshCw aria-hidden />
                <AlertTitle>New product details from dynarock.in</AlertTitle>
                <AlertDescription>
                    Facts, templates and follow-up plans can be updated to match the website.
                </AlertDescription>
                <div className="col-start-2 mt-1.5">
                    <Button size="sm" onClick={() => setOpen(true)}>
                        See what changes
                    </Button>
                </div>
            </Alert>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Update to match dynarock.in</DialogTitle>
                        <DialogDescription>
                            Anything your team has edited stays as it is. Emails already scheduled don’t change.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        {groups.map(({ key, label }) => (
                            <section key={key} className="space-y-1.5">
                                <h3 className="text-sm font-semibold">{label}</h3>
                                <Names label="Updated" names={changes[key].updated} />
                                <Names label="New" names={changes[key].added} />
                                <Names label="Edited by your team, please check" names={changes[key].kept} />
                            </section>
                        ))}
                    </div>
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Not now</DialogClose>
                        <Button onClick={update} disabled={apply.isPending}>
                            {apply.isPending && <Spinner data-icon="inline-start" />}
                            Update
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
