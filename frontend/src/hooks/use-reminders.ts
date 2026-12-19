"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

const key = ["reminders"] as const;

export const useReminders = (p: { scope?: "mine" | "all"; contactId?: string; done?: "true" | "false" }) =>
    useQuery({
        queryKey: [...key, p],
        queryFn: () => api.reminders.list(p),
        staleTime: 60_000,
        refetchInterval: 5 * 60_000,
    });

function useReminderMutation<A, R>(fn: (args: A) => Promise<R>) {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: fn,
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: key });
            void qc.invalidateQueries({ queryKey: ["analytics", "today"] });
            void qc.invalidateQueries({ queryKey: ["contacts", "detail"] });
        },
    });
}

export const useCreateReminder = () => useReminderMutation(api.reminders.create);

export const useUpdateReminder = () =>
    useReminderMutation(({ id, ...body }: { id: string; title?: string; dueAt?: string; done?: boolean }) =>
        api.reminders.update(id, body),
    );

export const useDeleteReminder = () => useReminderMutation(api.reminders.remove);
