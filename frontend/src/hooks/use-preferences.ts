"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { api, errorMessage, type Preferences, type User } from "@/lib/api";
import { writeDevice } from "@/lib/device-store";
import { setFormatPreferences } from "@/lib/format";
import { meKey, useMe } from "./use-auth";

const FALLBACK: Preferences = {
    density: "comfortable",
    textSize: "default",
    readingPane: "right",
    contactPanel: true,
    landingPage: "/inbox",
    dateFormat: "dmy",
    timeFormat: "12h",
    timeZone: "auto",
    emailFormat: "workspace",
    signatureOnReplies: true,
    replyBehaviour: "reply",
    markReadDelay: 0,
    undoSeconds: 10,
    confirmSend: false,
    remindSubject: true,
    remindAttachment: true,
    followUpDefault: "on",
    scheduleHour: 9,
    previewDevice: "desktop",
    remoteImages: "always",
    messageOrder: "oldest",
    notifyNewMail: true,
    notifyReplies: true,
    notifyBounces: true,
    notifyFollowUps: true,
    notifyApprovals: true,
    notifySound: "chime",
    notifyPreview: true,
    quietHours: { enabled: false, from: 20, to: 8 },
};

export function usePreferences(): Preferences {
    const { data: me } = useMe();
    return me?.preferences ?? FALLBACK;
}

export function useUpdatePreferences() {
    const qc = useQueryClient();
    return useMutation({
        mutationKey: ["preferences"],
        scope: { id: "preferences" },
        mutationFn: (patch: Partial<Preferences>) => api.auth.updatePreferences(patch),
        onMutate: (patch) => {
            const previous = qc.getQueryData<User | null>(meKey);
            if (previous)
                qc.setQueryData<User>(meKey, { ...previous, preferences: { ...previous.preferences, ...patch } });
            return { previous };
        },
        onError: (e, _patch, context) => {
            if (context?.previous) qc.setQueryData(meKey, context.previous);
            toast.error("Setting not saved", { description: errorMessage(e) });
        },
        onSuccess: (user) => {
            if (qc.isMutating({ mutationKey: ["preferences"] }) <= 1) qc.setQueryData(meKey, user);
        },
    });
}

export function useApplyPreferences(preferences: Preferences) {
    const { density, textSize } = preferences;
    setFormatPreferences(preferences);
    useEffect(() => {
        const { dataset } = document.documentElement;
        dataset.density = density;
        dataset.textSize = textSize;
        writeDevice("dynarock.appearance", { density, textSize });
    }, [density, textSize]);
    return `${preferences.dateFormat}|${preferences.timeFormat}|${preferences.timeZone}`;
}
