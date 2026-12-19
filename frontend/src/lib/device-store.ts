import { useSyncExternalStore } from "react";

const listeners = new Map<string, Set<() => void>>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
    if (typeof window === "undefined") return fallback;
    let raw: string | null = null;
    try {
        raw = window.localStorage.getItem(key);
    } catch {
        return fallback;
    }
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value as T;
    let value = fallback;
    if (raw !== null) {
        try {
            value = JSON.parse(raw) as T;
        } catch {
            value = fallback;
        }
    }
    cache.set(key, { raw, value });
    return value;
}

export function writeDevice<T>(key: string, value: T | null) {
    try {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        return;
    }
    listeners.get(key)?.forEach((l) => l());
}

export const readDevice = read;

export function useDevice<T>(key: string, fallback: T): [T, (value: T | null) => void] {
    const value = useSyncExternalStore(
        (listener) => {
            const set = listeners.get(key) ?? new Set();
            set.add(listener);
            listeners.set(key, set);
            window.addEventListener("storage", listener);
            return () => {
                set.delete(listener);
                window.removeEventListener("storage", listener);
            };
        },
        () => read(key, fallback),
        () => fallback,
    );
    return [value, (next) => writeDevice(key, next)];
}
