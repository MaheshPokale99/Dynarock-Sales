"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type WorkspacePatch } from "@/lib/api";

const key = ["workspace"] as const;

export const useWorkspace = () => useQuery({ queryKey: key, queryFn: api.workspace.get, staleTime: 5 * 60_000 });

export function useUpdateWorkspace() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (body: WorkspacePatch) => api.workspace.update(body),
        onSuccess: (workspace) => {
            qc.setQueryData(key, workspace);
            void qc.invalidateQueries({ queryKey: ["activity-log"] });
        },
    });
}

export function useWorkspaceLogo() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (dataUrl: string | null) => api.workspace.setLogo(dataUrl),
        onSuccess: (workspace) => qc.setQueryData(key, workspace),
    });
}

export const useActivityLog = (filters: { userId?: string; area?: string }) =>
    useInfiniteQuery({
        queryKey: ["activity-log", filters],
        queryFn: ({ pageParam }) => api.audit({ ...filters, before: pageParam }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
    });
