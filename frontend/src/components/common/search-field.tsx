"use client";

import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

export function SearchField({
    value,
    onSearch,
    placeholder,
    label,
    className,
}: {
    value: string;
    onSearch: (value: string) => void;
    placeholder: string;
    label: string;
    className?: string;
}) {
    const [text, setText] = useState(value);
    useEffect(() => {
        const next = text.trim();
        if (next === value) return;
        const timer = setTimeout(() => onSearch(next), 300);
        return () => clearTimeout(timer);
    });
    return (
        <InputGroup className={cn("w-full sm:w-64", className)}>
            <InputGroupAddon>
                <Search aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onSearch(text.trim())}
                placeholder={placeholder}
                aria-label={label}
            />
            {text && (
                <InputGroupAddon align="inline-end">
                    <InputGroupButton
                        size="icon-xs"
                        aria-label="Clear search"
                        onClick={() => {
                            setText("");
                            onSearch("");
                        }}
                    >
                        <X aria-hidden />
                    </InputGroupButton>
                </InputGroupAddon>
            )}
        </InputGroup>
    );
}
