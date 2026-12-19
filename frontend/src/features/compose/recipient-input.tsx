"use client";

import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { UserAvatar } from "@/components/common/user-avatar";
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
    const [text, setText] = useState("");
    const [active, setActive] = useState(0);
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
        setActive(0);
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.ctrlKey || e.metaKey) return;
        if (showList && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setActive((i) => (i + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
        } else if (e.key === "Enter" || e.key === "," || e.key === ";" || (e.key === "Tab" && text.trim())) {
            if (!text.trim()) {
                if (e.key !== "Tab") e.preventDefault();
                return;
            }
            e.preventDefault();
            const typed = parseAddresses(text);
            const picked = showList && !typed.every((p) => isEmail(p.email)) ? options[active] : undefined;
            add(picked ? [picked] : typed);
        } else if (e.key === "Backspace" && !text && value.length > 0) {
            onChange(value.slice(0, -1));
        } else if (e.key === "Escape" && text) {
            e.stopPropagation();
            setText("");
        }
    };

    return (
        <div className="relative flex items-start gap-2 border-b px-3 py-1">
            <label htmlFor={id} className="mt-1 w-7 shrink-0 text-sm text-muted-foreground">
                {label}
            </label>
            <div className="flex max-h-24 min-h-7 min-w-0 flex-1 flex-wrap items-center gap-1 overflow-y-auto">
                {value.map((email) => {
                    const valid = isEmail(email);
                    const name = knownNames.get(email);
                    return (
                        <span
                            key={email}
                            className={cn(
                                "flex h-6 max-w-full items-center gap-1 rounded-full border bg-secondary pr-0.5 pl-2 text-xs text-secondary-foreground",
                                !valid && "border-destructive bg-destructive/10 text-destructive",
                            )}
                            title={valid ? email : `${email} isn’t a complete email address`}
                        >
                            <span className="truncate">{name ?? email}</span>
                            <button
                                type="button"
                                className="rounded-full p-0.5 hover:bg-foreground/10"
                                onClick={() => onChange(value.filter((v) => v !== email))}
                                aria-label={`Remove ${email}`}
                            >
                                <X className="size-3" aria-hidden />
                            </button>
                        </span>
                    );
                })}
                <input
                    id={id}
                    className="min-w-28 flex-1 bg-transparent py-0.5 text-sm outline-none"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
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
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={showList}
                    aria-controls={`${id}-list`}
                    aria-activedescendant={showList ? `${id}-${active}` : undefined}
                />
            </div>
            {trailing}
            {showList && (
                <ul
                    id={`${id}-list`}
                    role="listbox"
                    aria-label="Suggestions"
                    className="absolute top-full right-2 left-10 z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg sm:right-auto sm:w-80"
                >
                    {options.map((o, i) => (
                        <li
                            key={o.email}
                            id={`${id}-${i}`}
                            role="option"
                            aria-selected={i === active}
                            className={cn(
                                "flex cursor-default items-center gap-2 rounded-md px-2 py-1 text-sm",
                                i === active && "bg-accent",
                            )}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                add([o]);
                            }}
                            onMouseEnter={() => setActive(i)}
                        >
                            <UserAvatar name={o.name || o.email} className="size-6" />
                            <span className="min-w-0">
                                <span className="block truncate font-medium">{o.name || o.email}</span>
                                {o.name && (
                                    <span className="block truncate text-xs text-muted-foreground">{o.email}</span>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
