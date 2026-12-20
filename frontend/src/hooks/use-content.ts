"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { aiKeys } from "./use-ai";
import { automationKeys } from "./use-automation";

const key = ["content-updates"] as const;

export const useContentUpdates = (enabled: boolean) =>
    useQuery({ queryKey: key, queryFn: api.content.updates, enabled, staleTime: 5 * 60_000 });

export function useApplyContentUpdates() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: api.content.apply,
        onSuccess: () =>
            Promise.all(
                [key, aiKeys.knowledge, ["templates"], automationKeys.sequences, ["activity-log"]].map((queryKey) =>
                    qc.invalidateQueries({ queryKey }),
                ),
            ),
    });
}
