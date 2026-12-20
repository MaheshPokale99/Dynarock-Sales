"use client";

import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Tip } from "@/components/common/tip";
import { UserAvatar } from "@/components/common/user-avatar";
import {
    Combobox,
    ComboboxChip,
    ComboboxChips,
    ComboboxChipsInput,
    ComboboxContent,
    ComboboxItem,
    ComboboxList,
    useComboboxAnchor,
} from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import { useDebounced } from "@/hooks/use-debounced";
import { api, type Address } from "@/lib/api";
import { isEmail, parseAddresses } from "@/lib/mail-format";
import { cn } from "@/lib/utils";

const knownNames = new Map<string, string>();

export const rememberNames = (people: Address[]) => {
    for (const p of people) if (p.name && p.name !== p.email) knownNames.set(p.email.toLowerCase(), p.name);
};

export function RecipientInput({
    label,
    value,
    onChange,
    autoFocus,
    trailing,
}: {
    label: string;
    value: string[];
    onChange: (next: string[]) => void;
    autoFocus?: boolean;
    trailing?: React.ReactNode;
}) {
    const id = useId();
    const anchor = useComboboxAnchor();
    const [text, setText] = useState("");
    const [highlighted, setHighlighted] = useState<string>();
    const [focused, setFocused] = useState(false);
    const q = useDebounced(text.trim(), 150);
    const suggestions = useQuery({
        queryKey: ["recipients", q],
        queryFn: () => api.recipients(q),
        enabled: q.length >= 1,
        staleTime: 60_000,
    });
    const options = (suggestions.data ?? []).filter((s) => !value.includes(s.email)).slice(0, 8);
    const showList = focused && text.trim().length >= 1 && options.length > 0;

    const add = (people: Address[]) => {
        rememberNames(people);
        onChange([...new Set([...value, ...people.map((p) => p.email).filter(Boolean)])]);
        setText("");
    };

    const onKeyDown: React.ComponentProps<typeof ComboboxChipsInput>["onKeyDown"] = (e) => {
        if (e.ctrlKey || e.metaKey) return;
        if (e.key === "Enter" || e.key === "," || e.key === ";" || (e.key === "Tab" && text.trim())) {
            e.preventBaseUIHandler();
            e.preventDefault();
            if (!text.trim()) return;
            const typed = parseAddresses(text);
            const picked =
                showList && !typed.every((p) => isEmail(p.email))
                    ? (options.find((o) => o.email === highlighted) ?? options[0])
                    : undefined;
            add(picked ? [picked] : typed);
        } else if (e.key === "Escape") {
            e.preventBaseUIHandler();
            if (!text) return;
            e.stopPropagation();
            setText("");
        }
    };

    return (
        <div className="flex items-start gap-2 border-b px-3 py-1">
            <Label htmlFor={id} className="mt-1 w-7 shrink-0 leading-5 font-normal text-muted-foreground">
                {label}
            </Label>
            <Combobox
                multiple
                autoHighlight
                items={options.map((o) => o.email)}
                filter={null}
                open={showList}
                value={value}
                onValueChange={(next, { reason }) => {
                    if (reason === "escape-key") return;
                    const picked = options.find((o) => next.includes(o.email));
                    if (picked) add([picked]);
                    else onChange(next);
                }}
                inputValue={text}
                onInputValueChange={(next, { reason }) => {
                    if (reason === "input-change") setText(next);
                }}
                onItemHighlighted={setHighlighted}
            >
                <ComboboxChips
                    ref={anchor}
                    className="max-h-24 min-h-7 min-w-0 flex-1 overflow-y-auto rounded-none border-0 p-0 focus-within:ring-0 has-data-[slot=combobox-chip]:px-0 dark:bg-transparent"
                >
                    {value.map((email) => {
                        const valid = isEmail(email);
                        return (
                            <Tip key={email} label={valid ? email : `${email} isn’t a complete email address`}>
                                <ComboboxChip
                                    removeLabel={`Remove ${email}`}
                                    className={cn(
                                        "h-6 max-w-full rounded-full border bg-secondary pl-2 font-normal text-secondary-foreground",
                                        !valid && "border-destructive bg-destructive/10 text-destructive",
                                    )}
                                >
                                    <span className="truncate">{knownNames.get(email) ?? email}</span>
                                </ComboboxChip>
                            </Tip>
                        );
                    })}
                    <ComboboxChipsInput
                        id={id}
                        className="min-w-28 bg-transparent py-0.5 text-sm"
                        onKeyDown={onKeyDown}
                        onFocus={() => setFocused(true)}
                        onBlur={() => {
                            setFocused(false);
                            if (text.trim()) add(parseAddresses(text));
                        }}
                        onPaste={(e) => {
                            const pasted = e.clipboardData.getData("text");
                            if (/[,;\s<]/.test(pasted.trim())) {
                                e.preventDefault();
                                add(parseAddresses(pasted));
                            }
                        }}
                        autoFocus={autoFocus}
                    />
                </ComboboxChips>
                <ComboboxContent
                    anchor={anchor}
                    aria-label="Suggestions"
                    className="w-80 data-[chips=true]:min-w-0 max-sm:w-(--anchor-width)"
                >
                    <ComboboxList>
                        {options.map((o) => (
                            <ComboboxItem key={o.email} value={o.email} className="pr-2">
                                <UserAvatar name={o.name || o.email} className="size-6" />
                                <span className="min-w-0">
                                    <span className="block truncate font-medium">{o.name || o.email}</span>
                                    {o.name && (
                                        <span className="block truncate text-xs text-muted-foreground">{o.email}</span>
                                    )}
                                </span>
                            </ComboboxItem>
                        ))}
                    </ComboboxList>
                </ComboboxContent>
            </Combobox>
            {trailing}
        </div>
    );
}
