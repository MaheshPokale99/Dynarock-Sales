"use client";

import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
    type InfiniteData,
    type Query,
    type QueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
    api,
    type SendInput,
    type Thread,
    type ThreadDetail,
    type ThreadFilters,
    type ThreadPage,
    type ThreadPatch,
} from "@/lib/api";
import { useNotificationsEnabled } from "@/lib/mail-notifications";

const POLL_MS = 30_000;

export const mailKeys = {
    mailbox: ["mailbox"] as const,
    threads: ["threads"] as const,
    lists: ["threads", "list"] as const,
    list: (filters: ThreadFilters) => ["threads", "list", filters] as const,
    counts: ["threads", "counts"] as const,
    thread: (id: string) => ["threads", "detail", id] as const,
    drafts: ["drafts"] as const,
};

interface PageCursor {
    before?: string;
    beforeId?: string;
}
type ThreadLists = InfiniteData<ThreadPage, PageCursor>;

export const useMailbox = () =>
    useQuery({
        queryKey: mailKeys.mailbox,
        queryFn: api.mailbox.status,
        staleTime: 30_000,
        refetchInterval: 60_000,
        refetchOnWindowFocus: true,
    });

export function useThreads(filters: ThreadFilters, enabled = true) {
    return useInfiniteQuery({
        queryKey: mailKeys.list(filters),
        queryFn: ({ pageParam }) => api.threads.list({ ...filters, ...pageParam }),
        initialPageParam: {} as PageCursor,
        getNextPageParam: (last): PageCursor | undefined =>
            last.nextBefore ? { before: last.nextBefore, beforeId: last.nextBeforeId ?? undefined } : undefined,
        enabled,
    });
}

export const useThreadCounts = () => {
    const alerts = useNotificationsEnabled();
    return useQuery({
        queryKey: mailKeys.counts,
        queryFn: api.threads.counts,
        refetchInterval: POLL_MS,
        refetchIntervalInBackground: alerts,
        refetchOnWindowFocus: true,
    });
};

export const threadQuery = (id: string) => ({
    queryKey: mailKeys.thread(id),
    queryFn: () => api.threads.get(id),
    staleTime: 30_000,
});

export const useThread = (id: string | null) => useQuery({ ...threadQuery(id ?? ""), enabled: Boolean(id) });

const isBehind = (q: Query, seen: string | null | undefined, latest: string) =>
    q.state.data !== undefined && (!seen || seen < latest);
const keepInFlight = { cancelRefetch: false };

export function useMailChanges() {
    const qc = useQueryClient();
    const { data } = useThreadCounts();
    const version = data?.version ?? null;
    const previous = useRef(version);

    useEffect(() => {
        if (!version) return;
        const changed = previous.current !== null && previous.current !== version;
        previous.current = version;
        void qc.invalidateQueries(
            {
                queryKey: mailKeys.lists,
                predicate: (q: Query) =>
                    isBehind(q, (q.state.data as ThreadLists | undefined)?.pages[0]?.counts.version, version),
            },
            keepInFlight,
        );
        void qc.invalidateQueries(
            {
                queryKey: ["threads", "detail"],
                predicate: (q: Query) => isBehind(q, (q.state.data as ThreadDetail | undefined)?.version, version),
            },
            keepInFlight,
        );
        if (changed) {
            void qc.invalidateQueries({ queryKey: ["ai", "suggestions"] }, keepInFlight);
            void qc.invalidateQueries({ queryKey: ["automation", "thread"] }, keepInFlight);
            void qc.invalidateQueries({ queryKey: ["analytics", "today"] }, keepInFlight);
        }
    }, [qc, version]);
}

function patchLists(qc: QueryClient, ids: Set<string>, change: (t: Thread) => Thread, version?: string) {
    qc.setQueriesData<ThreadLists>({ queryKey: mailKeys.lists }, (old) =>
        old
            ? {
                  ...old,
                  pages: old.pages.map((page, i) => ({
                      ...page,
                      threads: page.threads.map((t) => (ids.has(t.id) ? change(t) : t)),
                      counts: i === 0 && version ? { ...page.counts, version } : page.counts,
                  })),
              }
            : old,
    );
}

const applyPatch = (t: Thread, patch: ThreadPatch): Thread => ({
    ...t,
    ...(patch.unread !== undefined ? { unread: patch.unread } : {}),
    ...(patch.starred !== undefined ? { starred: patch.starred } : {}),
    ...(patch.pinned !== undefined ? { pinned: patch.pinned } : {}),
    ...(patch.snoozedUntil !== undefined ? { snoozedUntil: patch.snoozedUntil } : {}),
});

interface ThreadUpdate {
    id: string;
    patch: ThreadPatch;
    quiet?: boolean;
}

export function useUpdateThread() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, patch }: ThreadUpdate) => api.threads.update(id, patch),
        onMutate: ({ id, patch }) => {
            patchLists(qc, new Set([id]), (t) => applyPatch(t, patch));
            qc.setQueryData<ThreadDetail>(mailKeys.thread(id), (old) =>
                old ? { ...old, thread: applyPatch(old.thread, patch) } : old,
            );
        },
        onSuccess: (thread, { quiet }) => {
            qc.setQueryData<ThreadDetail>(mailKeys.thread(thread.id), (old) =>
                old ? { ...old, thread, version: thread.updatedAt } : old,
            );
            if (quiet) patchLists(qc, new Set([thread.id]), () => thread, thread.updatedAt);
            else void qc.invalidateQueries({ queryKey: mailKeys.lists });
            void qc.invalidateQueries({ queryKey: mailKeys.counts });
            void qc.invalidateQueries({ queryKey: ["analytics", "today"] });
        },
        onError: (_e, { id }) => {
            void qc.invalidateQueries({ queryKey: mailKeys.lists });
            void qc.invalidateQueries({ queryKey: mailKeys.thread(id) });
        },
    });
}

export function useBulkThreads() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ ids, patch }: { ids: string[]; patch: ThreadPatch }) => api.threads.bulk(ids, patch),
        onMutate: ({ ids, patch }) => patchLists(qc, new Set(ids), (t) => applyPatch(t, patch)),
        onSettled: () => {
            void qc.invalidateQueries({ queryKey: mailKeys.threads });
            void qc.invalidateQueries({ queryKey: ["analytics", "today"] });
        },
    });
}

export function useRefreshMail() {
    const qc = useQueryClient();
    return () => {
        void qc.invalidateQueries({ queryKey: mailKeys.threads });
        void qc.invalidateQueries({ queryKey: mailKeys.drafts });
        void qc.invalidateQueries({ queryKey: ["automation"] });
        void qc.invalidateQueries({ queryKey: ["contacts"] });
        void qc.invalidateQueries({ queryKey: ["analytics", "today"] });
    };
}

export function useSendEmail() {
    const refresh = useRefreshMail();
    return useMutation({ mutationFn: (input: SendInput) => api.emails.send(input), onSuccess: refresh });
}

export function useSyncNow() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: api.mailbox.sync,
        onSettled: () => {
            void qc.invalidateQueries({ queryKey: mailKeys.counts });
            void qc.invalidateQueries({ queryKey: mailKeys.mailbox });
        },
    });
}

export const useDrafts = () => useQuery({ queryKey: mailKeys.drafts, queryFn: api.drafts.list });

export function useDeleteDraft() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.drafts.remove(id),
        onSuccess: () => qc.invalidateQueries({ queryKey: mailKeys.drafts }),
    });
}
