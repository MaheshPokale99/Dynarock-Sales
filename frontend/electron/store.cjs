const fs = require("node:fs");
const path = require("node:path");

const DEFAULTS = Object.freeze({
    launchOnStartup: false,
    startMinimized: true,
    minimizeToTray: false,
    closeToTray: true,
    rememberWindow: true,
    nativeNotifications: true,
    zoom: 1,
});

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2;

const clampZoom = (value) => Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value)) * 100) / 100;

function readJson(file) {
    try {
        const value = JSON.parse(fs.readFileSync(file, "utf8"));
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
}

function writeJson(file, value) {
    const temporary = `${file}.tmp`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2));
    fs.renameSync(temporary, file);
}

function cleanSettings(input) {
    const clean = {};
    if (!input || typeof input !== "object") return clean;
    for (const [key, fallback] of Object.entries(DEFAULTS)) {
        const value = input[key];
        if (typeof value !== typeof fallback) continue;
        if (key === "zoom") {
            if (Number.isFinite(value)) clean.zoom = clampZoom(value);
        } else clean[key] = value;
    }
    return clean;
}

function createStore(directory) {
    const settingsFile = path.join(directory, "desktop-settings.json");
    const windowFile = path.join(directory, "window-state.json");
    let settings = { ...DEFAULTS, ...cleanSettings(readJson(settingsFile)) };
    return {
        settings: () => settings,
        update(patch) {
            const next = { ...settings, ...cleanSettings(patch) };
            writeJson(settingsFile, next);
            settings = next;
            return settings;
        },
        windowState: () => readJson(windowFile),
        saveWindowState: (state) => writeJson(windowFile, state),
    };
}

module.exports = { createStore, clampZoom };
