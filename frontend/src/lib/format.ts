import type { Preferences } from "@/lib/api";

type FormatPreferences = Pick<Preferences, "dateFormat" | "timeFormat" | "timeZone">;

let prefs: FormatPreferences = { dateFormat: "dmy", timeFormat: "12h", timeZone: "auto" };

export function setFormatPreferences(next: FormatPreferences) {
    prefs = { dateFormat: next.dateFormat, timeFormat: next.timeFormat, timeZone: next.timeZone };
}

const zone = () => (prefs.timeZone === "auto" ? undefined : prefs.timeZone);
const cache = new Map<string, Intl.DateTimeFormat>();

function format(date: Date, options: Intl.DateTimeFormatOptions) {
    const locale = prefs.dateFormat === "mdy" ? "en-US" : "en-GB";
    const key = `${locale}|${prefs.timeZone}|${JSON.stringify(options)}`;
    let formatter = cache.get(key);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: zone() });
        cache.set(key, formatter);
    }
    return formatter.format(date);
}

export const formatTime = (value: string | Date) =>
    format(new Date(value), { hour: "numeric", minute: "2-digit", hour12: prefs.timeFormat === "12h" });

export const dayKey = (value: string | Date) => {
    const d = new Date(value);
    const part = (type: "year" | "month" | "day") =>
        new Intl.DateTimeFormat("en-US", { [type]: type === "year" ? "numeric" : "2-digit", timeZone: zone() }).format(
            d,
        );
    return `${part("year")}-${part("month")}-${part("day")}`;
};

export function formatDate(value: string | Date, style: "short" | "medium" | "numeric" = "medium") {
    const d = new Date(value);
    if (prefs.dateFormat === "ymd" && style !== "short") return dayKey(d);
    if (style === "numeric") return format(d, { day: "2-digit", month: "2-digit", year: "2-digit" });
    return format(d, { day: "numeric", month: "short", ...(style === "medium" ? { year: "numeric" } : {}) });
}

export function formatCalendarDay(day: string) {
    if (prefs.dateFormat === "ymd") return day;
    return new Intl.DateTimeFormat(prefs.dateFormat === "mdy" ? "en-US" : "en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(`${day}T00:00:00Z`));
}

export const formatWeekday = (value: string | Date, style: "short" | "long" = "short") =>
    format(new Date(value), { weekday: style });

export const formatDateTime = (value: string | Date) => `${formatDate(value, "short")}, ${formatTime(value)}`;

export const formatFull = (value: string | Date) =>
    `${formatWeekday(value)}, ${formatDate(value)}, ${formatTime(value)}`;

export function formatListTime(value: string | Date) {
    const now = new Date();
    const key = dayKey(value);
    if (key === dayKey(now)) return formatTime(value);
    return key.slice(0, 4) === dayKey(now).slice(0, 4) ? formatDate(value, "short") : formatDate(value, "numeric");
}

export function formatWhen(value: string | Date) {
    const now = new Date();
    const key = dayKey(value);
    if (key === dayKey(now)) return `Today, ${formatTime(value)}`;
    if (key === dayKey(new Date(now.getTime() + 86_400_000))) return `Tomorrow, ${formatTime(value)}`;
    return `${formatWeekday(value)} ${formatDate(value, "short")}, ${formatTime(value)}`;
}
