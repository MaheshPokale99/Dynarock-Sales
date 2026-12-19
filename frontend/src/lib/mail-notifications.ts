import type { Preferences } from "@/lib/api";
import { desktop } from "@/lib/desktop";
import { useDevice, writeDevice } from "@/lib/device-store";

const ENABLED_KEY = "dynarock.mailNotifications.enabled";
export const NAVIGATE_EVENT = "dynarock:navigate";

export type NotificationSound = Preferences["notifySound"];
export type NotificationState = "desktop" | "granted" | "default" | "denied" | "unsupported";

let audio: AudioContext | null = null;

export const useNotificationsEnabled = () => useDevice<boolean>(ENABLED_KEY, false)[0];
export const disableNotifications = () => writeDevice(ENABLED_KEY, null);

export function notificationState(): NotificationState {
    if (typeof window === "undefined") return "unsupported";
    if (desktop()) return "desktop";
    return "Notification" in window ? Notification.permission : "unsupported";
}

function audioContext(): AudioContext | null {
    if (typeof window === "undefined" || !window.AudioContext) return null;
    audio ??= new window.AudioContext();
    return audio;
}

export async function resumeAudio(): Promise<void> {
    const context = audioContext();
    if (context?.state === "suspended") await context.resume().catch(() => undefined);
}

export async function enableNotifications(): Promise<NotificationState> {
    if (notificationState() === "default") await Notification.requestPermission();
    writeDevice(ENABLED_KEY, true);
    await resumeAudio();
    return notificationState();
}

type Note = [frequency: number, start: number, length: number];
const SOUNDS: Record<Exclude<NotificationSound, "none">, { type: OscillatorType; volume: number; notes: Note[] }> = {
    chime: {
        type: "sine",
        volume: 0.12,
        notes: [
            [784, 0, 0.28],
            [1175, 0.13, 0.42],
        ],
    },
    ping: { type: "sine", volume: 0.12, notes: [[988, 0, 0.22]] },
    soft: { type: "triangle", volume: 0.07, notes: [[523, 0, 0.45]] },
};

export async function playSound(sound: NotificationSound): Promise<void> {
    if (sound === "none") return;
    await resumeAudio();
    const context = audioContext();
    if (context?.state !== "running") return;
    const { type, notes, volume } = SOUNDS[sound];
    for (const [frequency, start, length] of notes) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const at = context.currentTime + start;
        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(at);
        oscillator.stop(at + length + 0.02);
    }
}

export function inQuietHours(preferences: Preferences, now = new Date()): boolean {
    const { enabled, from, to } = preferences.quietHours;
    if (!enabled || from === to) return false;
    const hour =
        preferences.timeZone === "auto"
            ? now.getHours()
            : Number(
                  new Intl.DateTimeFormat("en-GB", {
                      hour: "2-digit",
                      hourCycle: "h23",
                      timeZone: preferences.timeZone,
                  }).format(now),
              );
    return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

export const openInApp = (url: string) => window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: url }));

export async function showSystemNotification(input: { title: string; body: string; url: string }): Promise<boolean> {
    const bridge = desktop();
    if (bridge) return bridge.notify({ ...input, silent: true }).catch(() => false);
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    try {
        const notification = new Notification(input.title, { body: input.body, silent: true, tag: input.url });
        notification.onclick = () => {
            window.focus();
            notification.close();
            openInApp(input.url);
        };
        return true;
    } catch {
        return false;
    }
}
