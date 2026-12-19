"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { ALL_NAV_ITEMS } from "@/config/navigation";

const GROUPS: { title: string; items: [keys: string[], label: string][] }[] = [
    {
        title: "Anywhere",
        items: [
            [["Ctrl", "K"], "Search"],
            [["C"], "Compose"],
            [["Ctrl", "B"], "Show or hide the sidebar"],
            [["?"], "Show this list"],
        ],
    },
    {
        title: "Go to",
        items: ALL_NAV_ITEMS.filter((i) => i.shortcut).map((i) => [i.shortcut!.toUpperCase().split(" "), i.label]),
    },
    {
        title: "Inbox",
        items: [
            [["J"], "Next conversation"],
            [["K"], "Previous conversation"],
            [["X"], "Select conversation"],
            [["S"], "Star"],
            [["U"], "Mark as unread"],
            [["E"], "Close or reopen"],
            [["Esc"], "Back to the list"],
            [["/"], "Filter the list"],
        ],
    },
    {
        title: "Writing",
        items: [
            [["R"], "Reply"],
            [["A"], "Reply all"],
            [["F"], "Forward"],
            [["Ctrl", "Enter"], "Send (asks first)"],
            [["Ctrl", "Shift", "P"], "Preview"],
        ],
    },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Keyboard shortcuts</DialogTitle>
                    <DialogDescription>Single keys work whenever you aren’t typing in a field.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {GROUPS.map((group) => (
                        <section key={group.title}>
                            <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">{group.title}</h3>
                            <dl className="space-y-1">
                                {group.items.map(([keys, label]) => (
                                    <div key={label} className="flex items-center justify-between gap-3 text-sm">
                                        <dt>{label}</dt>
                                        <dd>
                                            <KbdGroup>
                                                {keys.map((k) => (
                                                    <Kbd key={k}>{k}</Kbd>
                                                ))}
                                            </KbdGroup>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>
                    ))}
                </div>
            </DialogContent>
        </Dialog>
    );
}
