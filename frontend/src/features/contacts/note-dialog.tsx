"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAddNote } from "@/hooks/use-contacts";
import { errorMessage } from "@/lib/api";

export function NoteDialog({
    contactId,
    trigger,
    children,
}: {
    contactId: string;
    trigger: React.ReactElement<Record<string, unknown>>;
    children: React.ReactNode;
}) {
    const add = useAddNote();
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        add.mutate(
            { id: contactId, text: text.trim() },
            {
                onSuccess: () => {
                    toast.success("Note added to the timeline");
                    setText("");
                    setOpen(false);
                },
                onError: (err) => toast.error(errorMessage(err)),
            },
        );
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={trigger}>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>Add a note</DialogTitle>
                        <DialogDescription>The whole team sees it on this contact’s timeline.</DialogDescription>
                    </DialogHeader>
                    <Textarea
                        rows={5}
                        maxLength={2000}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Called today. Wants pricing for 2,000 students."
                        aria-label="Note"
                        autoFocus
                    />
                    <DialogFooter>
                        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
                        <Button type="submit" disabled={!text.trim() || add.isPending}>
                            {add.isPending && <Spinner data-icon="inline-start" />}
                            Add note
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
