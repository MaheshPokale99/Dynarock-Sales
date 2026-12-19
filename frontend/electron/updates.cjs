const fs = require("node:fs");
const path = require("node:path");

const FIRST_CHECK_MS = 30_000;
const CHECK_EVERY_MS = 6 * 60 * 60_000;

function createUpdates({ app, log, onChange, beforeInstall }) {
    let state = { status: "unsupported" };
    const set = (next) => {
        state = next;
        onChange(state);
    };
    const configured = app.isPackaged && fs.existsSync(path.join(process.resourcesPath, "app-update.yml"));
    if (!configured)
        return {
            state: () => state,
            check: () => Promise.resolve(state),
            install: () => undefined,
            start: () => undefined,
        };

    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.logger = { info: log.info, warn: log.warn, error: log.error, debug: () => undefined };
    state = { status: "idle" };

    autoUpdater.on("checking-for-update", () => set({ status: "checking" }));
    autoUpdater.on("update-not-available", () => set({ status: "current" }));
    autoUpdater.on("update-available", (info) => set({ status: "available", version: info.version }));
    autoUpdater.on("download-progress", (progress) =>
        set({ status: "downloading", version: state.version, percent: Math.round(progress.percent) }),
    );
    autoUpdater.on("update-downloaded", (info) => set({ status: "ready", version: info.version }));
    autoUpdater.on("error", (error) => {
        log.error("update failed", error?.message);
        if (state.status !== "ready")
            set({ status: "error", message: "Check the internet connection and try again later." });
    });

    const check = async () => {
        if (!["checking", "downloading", "available", "ready"].includes(state.status))
            await autoUpdater.checkForUpdates().catch(() => undefined);
        return state;
    };
    return {
        state: () => state,
        check,
        install: () => {
            if (state.status !== "ready") return;
            beforeInstall();
            autoUpdater.quitAndInstall(false, true);
        },
        start: () => {
            setTimeout(() => void check(), FIRST_CHECK_MS).unref();
            setInterval(() => void check(), CHECK_EVERY_MS).unref();
        },
    };
}

module.exports = { createUpdates };
