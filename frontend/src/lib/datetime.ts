import { formatWhen } from "@/lib/format";

const pad = (n: number) => String(n).padStart(2, "0");

export function toLocalInput(iso: string | Date): string {
    const d = new Date(iso);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromLocalInput = (value: string) => new Date(value).toISOString();

export function nextWorkingSlot(hour: number, skipToMonday = false): Date {
    const d = new Date();
    d.setHours(hour, 0, 0, 0);
    if (skipToMonday) {
        d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
        return d;
    }
    if (d.getTime() < Date.now() + 3_600_000) d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d;
}

export const whenLabel = (iso: string | Date) => formatWhen(iso);

export const hourLabel = (hour: number) => {
    const h = hour % 24;
    return `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "am" : "pm"}`;
};

export function snoozeOptions(hour: number): { label: string; at: Date }[] {
    const later = new Date(Date.now() + 3 * 3_600_000);
    later.setMinutes(0, 0, 0);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(hour, 0, 0, 0);
    const inThreeDays = new Date(tomorrow);
    inThreeDays.setDate(inThreeDays.getDate() + 2);
    return [
        { label: "Later today", at: later },
        { label: "Tomorrow", at: tomorrow },
        { label: "In 3 days", at: inThreeDays },
        { label: "Next Monday", at: nextWorkingSlot(hour, true) },
    ];
}
