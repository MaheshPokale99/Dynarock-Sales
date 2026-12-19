"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function useUrlParams() {
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    const set = (patch: Record<string, string | null | undefined>) => {
        const next = new URLSearchParams(params.toString());
        for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        const query = next.toString();
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    };
    return { get: (key: string) => params.get(key) ?? "", set };
}
