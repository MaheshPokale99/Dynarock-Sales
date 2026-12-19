"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
    api,
    type BulkContactChange,
    type ContactFilters,
    type ContactInput,
    type ContactStage,
    type ImportRow,
    type OrganizationInput,
    type OrganizationType,
    type Pipeline,
} from "@/lib/api";

export const contactKeys = {
    all: ["contacts"] as const,
    list: (p: object) => ["contacts", "list", p] as const,
    detail: (id: string) => ["contacts", "detail", id] as const,
    pipeline: (p: object) => ["contacts", "pipeline", p] as const,
    orgs: ["organizations"] as const,
    orgList: (p: object) => ["organizations", "list", p] as const,
    org: (id: string) => ["organizations", "detail", id] as const,
};

export const useContacts = (p: ContactFilters & { page: number }) =>
    useQuery({ queryKey: contactKeys.list(p), queryFn: () => api.contacts.list(p), placeholderData: keepPreviousData });

export const useContact = (id: string) =>
    useQuery({ queryKey: contactKeys.detail(id), queryFn: () => api.contacts.get(id) });

export const usePipeline = (p: { q?: string; ownerId?: string }) =>
    useQuery({ queryKey: contactKeys.pipeline(p), queryFn: () => api.pipeline(p), placeholderData: keepPreviousData });

function useRefresh() {
    const qc = useQueryClient();
    return () => {
        void qc.invalidateQueries({ queryKey: contactKeys.all });
        void qc.invalidateQueries({ queryKey: contactKeys.orgs });
        void qc.invalidateQueries({ queryKey: ["threads", "detail"] });
        void qc.invalidateQueries({ queryKey: ["reminders"] });
    };
}

function useContactMutation<A, R>(fn: (args: A) => Promise<R>) {
    const refresh = useRefresh();
    return useMutation({ mutationFn: fn, onSuccess: refresh });
}

export const useContactTags = () =>
    useQuery({ queryKey: ["contacts", "tags"], queryFn: api.contacts.tags, staleTime: 60_000 });

export const useDuplicates = (enabled: boolean) =>
    useQuery({ queryKey: ["contacts", "duplicates"], queryFn: api.contacts.duplicates, enabled });

export const useBulkContacts = () =>
    useContactMutation(({ ids, change }: { ids: string[]; change: BulkContactChange }) =>
        api.contacts.bulk(ids, change),
    );

export const useImportContacts = () =>
    useContactMutation(
        ({ rows, ...options }: { rows: ImportRow[]; updateExisting: boolean; createColleges: boolean }) =>
            api.contacts.import(rows, options),
    );

export const useMergeContacts = () =>
    useContactMutation(({ keepId, mergeId }: { keepId: string; mergeId: string }) =>
        api.contacts.merge(keepId, mergeId),
    );

export const useAddNote = () =>
    useContactMutation(({ id, text }: { id: string; text: string }) => api.contacts.note(id, text));

export const useDeleteContact = () => useContactMutation((id: string) => api.contacts.remove(id));

export function useMoveStage() {
    const qc = useQueryClient();
    const refresh = useRefresh();
    return useMutation({
        mutationFn: ({ id, stage, lostReason }: { id: string; stage: ContactStage; lostReason?: string }) =>
            api.contacts.update(id, { stage, lostReason }),
        onMutate: async ({ id, stage }) => {
            const queryKey = ["contacts", "pipeline"];
            await qc.cancelQueries({ queryKey });
            const previous = qc.getQueriesData<Pipeline>({ queryKey });
            qc.setQueriesData<Pipeline>({ queryKey }, (old) => {
                const moved = old?.stages.flatMap((s) => s.contacts).find((c) => c.id === id);
                if (!old || !moved) return old;
                return {
                    stages: old.stages.map((s) => {
                        const without = s.contacts.filter((c) => c.id !== id);
                        const total = s.total - (s.contacts.length - without.length);
                        return s.stage === stage
                            ? { ...s, total: total + 1, contacts: [{ ...moved, stage }, ...without] }
                            : { ...s, total, contacts: without };
                    }),
                };
            });
            return { previous };
        },
        onError: (_e, _v, context) => context?.previous.forEach(([k, data]) => qc.setQueryData(k, data)),
        onSettled: refresh,
    });
}

export function useCreateContact() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (body: ContactInput & { email: string }) => api.contacts.create(body),
        onSuccess: refresh,
    });
}

export function useUpdateContact() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: ({ id, ...body }: ContactInput & { id: string }) => api.contacts.update(id, body),
        onSuccess: refresh,
    });
}

export const useOrganizations = (p: { q?: string; type?: OrganizationType } = {}) =>
    useQuery({
        queryKey: contactKeys.orgList(p),
        queryFn: () => api.organizations.list(p),
        placeholderData: keepPreviousData,
    });

export const useOrganization = (id: string) =>
    useQuery({ queryKey: contactKeys.org(id), queryFn: () => api.organizations.get(id) });

export function useCreateOrganization() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (body: OrganizationInput & { name: string }) => api.organizations.create(body),
        onSuccess: refresh,
    });
}

export function useUpdateOrganization() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: ({ id, ...body }: OrganizationInput & { id: string }) => api.organizations.update(id, body),
        onSuccess: refresh,
    });
}
