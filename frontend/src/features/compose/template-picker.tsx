"use client";

import { FileText, Settings2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { useTemplates } from "@/hooks/use-templates";
import { api, errorMessage } from "@/lib/api";
import { TEMPLATE_CATEGORY_LABELS } from "@/lib/labels";

export function TemplatePicker({
    to,
    onPick,
}: {
    to: string[];
    onPick: (t: { subject: string; html: string }) => void;
}) {
    const router = useRouter();
    const { data: templates } = useTemplates();
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const categories = [...new Set((templates ?? []).map((t) => t.category))];

    const pick = async (id: string) => {
        setOpen(false);
        setBusy(true);
        try {
            onPick(await api.templates.render(id, to));
        } catch (e) {
            toast.error(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <Tip label="Insert a template">
                <PopoverTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            aria-label="Insert a template"
                        />
                    }
                >
                    {busy ? <Spinner /> : <FileText aria-hidden />}
                </PopoverTrigger>
            </Tip>
            <PopoverContent side="top" align="start" className="w-80 p-0">
                <Command>
                    <CommandInput placeholder="Find a template…" />
                    <CommandList>
                        <CommandEmpty>No template found.</CommandEmpty>
                        {categories.map((cat) => (
                            <CommandGroup key={cat} heading={TEMPLATE_CATEGORY_LABELS[cat]}>
                                {(templates ?? [])
                                    .filter((t) => t.category === cat)
                                    .map((t) => (
                                        <CommandItem
                                            key={t.id}
                                            value={`${t.name} ${t.subject} ${t.id}`}
                                            onSelect={() => void pick(t.id)}
                                        >
                                            <span className="min-w-0">
                                                <span className="block truncate">{t.name}</span>
                                                <span className="block truncate text-xs text-muted-foreground">
                                                    {t.subject}
                                                </span>
                                            </span>
                                        </CommandItem>
                                    ))}
                            </CommandGroup>
                        ))}
                        <CommandGroup>
                            <CommandItem value="manage templates" onSelect={() => router.push("/templates")}>
                                <Settings2 aria-hidden />
                                Manage templates
                            </CommandItem>
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
