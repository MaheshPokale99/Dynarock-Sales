"use client";

import { useEffect, useRef } from "react";

const SEQUENCE_MS = 1000;
let leader: { key: string; at: number } | null = null;

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest("input, textarea, select, [contenteditable=true]")));

const hasOverlay = () =>
    Boolean(
        document.querySelector(
            '[role="dialog"][data-open]:not([data-slot="popover-content"]), [role="alertdialog"][data-open], [role="menu"][data-open], [role="listbox"][data-open]',
        ),
    );

export function useHotkeys(map: Record<string, (e: KeyboardEvent) => void>, enabled = true) {
    const latest = useRef(map);
    useEffect(() => {
        latest.current = map;
    });

    useEffect(() => {
        if (!enabled) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.defaultPrevented || e.isComposing || e.repeat) return;
            const mod = e.ctrlKey || e.metaKey;
            const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            if (mod) {
                const handler = latest.current[`mod+${key}`];
                if (handler) {
                    e.preventDefault();
                    handler(e);
                }
                return;
            }
            if (e.altKey || isTyping(e.target) || hasOverlay()) return;
            const pending = leader && Date.now() - leader.at < SEQUENCE_MS ? leader.key : null;
            const handler = pending ? latest.current[`${pending} ${key}`] : latest.current[key];
            if (handler) {
                e.preventDefault();
                handler(e);
                setTimeout(() => {
                    leader = null;
                });
                return;
            }
            if (key === "g" && !pending) leader = { key, at: Date.now() };
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [enabled]);
}
