"use client";

import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNotificationsEnabled } from "@/lib/mail-notifications";
import { aiKeys } from "./use-ai";
import { automationKeys } from "./use-automation";
import { mailKeys } from "./use-mail";

const PULSE_MS = 60_000;
const FOCUS_AFTER_MS = 30_000;

export function usePulse() {
    const qc = useQueryClient();
    const alerts = useNotificationsEnabled();

    useQuery({
        queryKey: ["pulse"],
        queryFn: async () => {
            const startedAt = Date.now();
            const pulse = await api.pulse();
            const store = (key: QueryKey, value: object) => {
                const old = qc.getQueryState(key);
                if (old && old.dataUpdatedAt > startedAt) return false;
                qc.setQueryData(key, value);
                return old?.data !== undefined && JSON.stringify(old.data) !== JSON.stringify(value);
            };
            const refresh = (queryKey: QueryKey) => void qc.invalidateQueries({ queryKey }, { cancelRefetch: false });

            store(mailKeys.counts, pulse.threads);
            store(mailKeys.mailbox, pulse.mailbox);
            const approvals = store(aiKeys.counts, pulse.approvals);
            const scheduled = store(automationKeys.counts, pulse.scheduled);
            if (approvals) refresh(["ai", "suggestions", "list"]);
            if (scheduled) refresh(["automation", "scheduled"]);
            if (approvals || scheduled) refresh(["analytics", "today"]);
            return pulse;
        },
        initialData: null,
        staleTime: Infinity,
        refetchInterval: PULSE_MS,
        refetchIntervalInBackground: alerts,
        refetchOnWindowFocus: (query) => (Date.now() - query.state.dataUpdatedAt > FOCUS_AFTER_MS ? "always" : false),
    });
}
