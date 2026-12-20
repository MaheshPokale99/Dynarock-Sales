const path = require("node:path");
const {
    app,
    BrowserWindow,
    dialog,
    ipcMain,
    Menu,
    nativeImage,
    nativeTheme,
    net,
    Notification,
    powerMonitor,
    screen,
    session,
    shell,
    Tray,
} = require("electron");
const { createLog } = require("./log.cjs");
const { clampZoom, createStore } = require("./store.cjs");
const { createUpdates } = require("./updates.cjs");
const { initialBounds, trackWindow } = require("./window-state.cjs");

const APP_ID = "in.dynarock.sales";
const APP_NAME = "Dynarock Sales";
const HIDDEN_FLAG = "--hidden";
const STATUS_PAGE = path.join(__dirname, "pages", "status.html");
const RETRY_MS = [3_000, 5_000, 10_000, 20_000, 30_000];
const EXTERNAL_PROTOCOLS = new Set(["https:", "http:", "mailto:", "tel:"]);
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write", "fullscreen", "notifications"]);

const appUrl = new URL(
    process.env.DYNAROCK_APP_URL || (app.isPackaged ? "https://sales.dynarock.in" : "http://localhost:3000"),
);
if (!["http:", "https:"].includes(appUrl.protocol)) throw new Error("DYNAROCK_APP_URL must use HTTP or HTTPS");

if (process.env.DYNAROCK_USER_DATA) app.setPath("userData", path.resolve(process.env.DYNAROCK_USER_DATA));
if (process.platform === "win32") app.setAppUserModelId(APP_ID);

let log;
let store;
let updates;
let mainWindow;
let tray;
let icon;
let isQuitting = false;
let unread = 0;
let statusShown = null;
let pendingPath = null;
let retryTimer;
let retryCount = 0;
let lastCrash = 0;
const openNotifications = new Set();

const isAppUrl = (url) => {
    try {
        return new URL(url).origin === appUrl.origin;
    } catch {
        return false;
    }
};

const isTrusted = (event) => {
    const frame = event.senderFrame;
    return Boolean(
        frame && mainWindow && event.sender === mainWindow.webContents && frame.parent === null && isAppUrl(frame.url),
    );
};

function openExternal(url) {
    try {
        const target = new URL(url);
        if (EXTERNAL_PROTOCOLS.has(target.protocol))
            void shell.openExternal(target.href).catch((error) => log.warn("could not open link", error.message));
    } catch {
        return;
    }
}

const inAppPath = (value) => {
    try {
        const target = new URL(typeof value === "string" ? value : "/", appUrl);
        return target.origin === appUrl.origin ? `${target.pathname}${target.search}${target.hash}` : "/";
    } catch {
        return "/";
    }
};

function send(channel, value) {
    if (mainWindow && !mainWindow.isDestroyed() && isAppUrl(mainWindow.webContents.getURL()))
        mainWindow.webContents.send(channel, value);
}

function showWindow() {
    if (!mainWindow) createWindow(true);
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
}

function goTo(target) {
    showWindow();
    if (statusShown || !isAppUrl(mainWindow.webContents.getURL())) pendingPath = target;
    else send("dynarock:navigate", target);
}

function command(name) {
    showWindow();
    send("dynarock:command", name);
}

function showStatus(state) {
    statusShown = state;
    if (!mainWindow || mainWindow.isDestroyed()) return Promise.resolve();
    return mainWindow
        .loadFile(STATUS_PAGE, { query: { state, app: new URL(pendingPath ?? "/", appUrl).href } })
        .catch(() => undefined);
}

function openApp() {
    clearTimeout(retryTimer);
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const target = new URL(pendingPath ?? "/", appUrl).href;
    void mainWindow.loadURL(target).catch(() => undefined);
}

async function reachable() {
    try {
        const response = await net.fetch(new URL("/login", appUrl).href, {
            method: "HEAD",
            signal: AbortSignal.timeout(8_000),
        });
        return response.status < 500;
    } catch {
        return false;
    }
}

function retryLater() {
    clearTimeout(retryTimer);
    const delay = RETRY_MS[Math.min(retryCount, RETRY_MS.length - 1)];
    retryCount += 1;
    retryTimer = setTimeout(async () => {
        if (!statusShown || isQuitting) return;
        if (await reachable()) openApp();
        else retryLater();
    }, delay);
}

async function lostConnection(state, failedUrl) {
    if (isAppUrl(failedUrl) && !pendingPath) pendingPath = inAppPath(failedUrl);
    await showStatus(state);
    retryLater();
}

function setZoom(value) {
    const zoom = clampZoom(value);
    mainWindow?.webContents.setZoomFactor(zoom);
    if (zoom !== store.settings().zoom) store.update({ zoom });
}

function applyStartup() {
    if (!app.isPackaged) return;
    app.setLoginItemSettings({ openAtLogin: store.settings().launchOnStartup, args: [HIDDEN_FLAG] });
}

function handleKeys(event, input) {
    if (input.type !== "keyDown" || !mainWindow) return;
    const mod = input.control || input.meta;
    const key = input.key.toLowerCase();
    const contents = mainWindow.webContents;
    const run = (action) => {
        event.preventDefault();
        action();
    };
    if (key === "f11") return run(() => mainWindow.setFullScreen(!mainWindow.isFullScreen()));
    if (key === "f5" || (mod && !input.alt && key === "r"))
        return run(() => (statusShown ? openApp() : contents.reload()));
    if (input.alt && !mod && key === "arrowleft") return run(() => contents.navigationHistory.goBack());
    if (input.alt && !mod && key === "arrowright") return run(() => contents.navigationHistory.goForward());
    if (!app.isPackaged && mod && input.shift && key === "i") return run(() => contents.toggleDevTools());
    if (!mod || input.alt) return;
    const zoom = store.settings().zoom;
    if (key === "=" || key === "+") return run(() => setZoom(zoom + 0.1));
    if (key === "-") return run(() => setZoom(zoom - 0.1));
    if (key === "0") return run(() => setZoom(1));
    if (input.shift) return;
    if (key === "n") return run(() => command("compose"));
    if (key === ",") return run(() => command("settings"));
    if (key === "q") return run(() => app.quit());
}

function showContextMenu(_event, params) {
    const contents = mainWindow.webContents;
    const items = [];
    for (const word of params.dictionarySuggestions.slice(0, 5))
        items.push({ label: word, click: () => contents.replaceMisspelling(word) });
    if (params.misspelledWord) {
        items.push({
            label: "Add to dictionary",
            click: () => contents.session.addWordToSpellCheckerDictionary(params.misspelledWord),
        });
        items.push({ type: "separator" });
    }
    if (params.linkURL && EXTERNAL_PROTOCOLS.has(new URL(params.linkURL).protocol)) {
        if (!isAppUrl(params.linkURL))
            items.push({ label: "Open link in browser", click: () => openExternal(params.linkURL) });
        items.push({
            label: "Copy link",
            click: () => require("electron").clipboard.writeText(params.linkURL.replace(/^mailto:/, "")),
        });
        items.push({ type: "separator" });
    }
    if (params.isEditable) {
        items.push({ role: "undo" }, { role: "redo" }, { type: "separator" });
        items.push({ role: "cut", enabled: params.editFlags.canCut });
    }
    if (params.isEditable || params.selectionText) items.push({ role: "copy", enabled: params.editFlags.canCopy });
    if (params.isEditable) {
        items.push({ role: "paste", enabled: params.editFlags.canPaste });
        items.push({
            label: "Paste without formatting",
            role: "pasteAndMatchStyle",
            enabled: params.editFlags.canPaste,
        });
        items.push({ role: "selectAll" });
    }
    while (items.at(-1)?.type === "separator") items.pop();
    if (items.length) Menu.buildFromTemplate(items).popup({ window: mainWindow });
}

function themedIcon() {
    const file = nativeTheme.shouldUseDarkColorsForSystemIntegratedUI ? "tray-dark.png" : "tray-light.png";
    return nativeImage.createFromPath(path.join(__dirname, "assets", file));
}

function trayImage() {
    return icon.resize({ width: 32, height: 32, quality: "best" });
}

function refreshIcons() {
    icon = themedIcon();
    tray?.setImage(trayImage());
    mainWindow?.setIcon(icon);
}

function createWindow(visible) {
    const saved = store.settings().rememberWindow ? store.windowState() : null;
    const { maximized, ...bounds } = initialBounds(screen, saved);
    const window = new BrowserWindow({
        ...bounds,
        show: false,
        title: APP_NAME,
        icon,
        autoHideMenuBar: true,
        backgroundColor: nativeTheme.shouldUseDarkColors ? "#0a0a0a" : "#fafafa",
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            webviewTag: false,
            spellcheck: true,
            zoomFactor: store.settings().zoom,
        },
    });
    mainWindow = window;
    const contents = window.webContents;

    if (visible) {
        if (maximized) window.maximize();
        window.show();
    } else if (maximized) window.once("show", () => window.maximize());

    trackWindow(window, (state) => {
        try {
            if (store.settings().rememberWindow) store.saveWindowState(state);
        } catch (error) {
            log.warn("window position not saved", error.message);
        }
    });

    contents.setWindowOpenHandler(({ url }) => {
        openExternal(url);
        return { action: "deny" };
    });
    contents.on("will-navigate", (event) => {
        if (isAppUrl(event.url)) return;
        event.preventDefault();
        openExternal(event.url);
    });
    contents.on("will-attach-webview", (event) => event.preventDefault());
    contents.on("before-input-event", handleKeys);
    contents.on("context-menu", showContextMenu);
    contents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
        if (!isMainFrame || code === -3) return;
        log.warn("page did not load", String(code), description);
        void lostConnection("offline", url);
    });
    contents.on("did-navigate", (_event, url, status) => {
        if (!isAppUrl(url)) return;
        if (status >= 500) {
            log.warn("server answered", String(status));
            void lostConnection("server", url);
            return;
        }
        statusShown = null;
        pendingPath = null;
        retryCount = 0;
        clearTimeout(retryTimer);
        contents.navigationHistory.clear();
    });
    contents.on("did-finish-load", () => contents.setZoomFactor(store.settings().zoom));
    contents.on("render-process-gone", (_event, details) => {
        log.error("page process ended", details.reason);
        if (isQuitting || details.reason === "clean-exit") return;
        const again = Date.now() - lastCrash < 60_000;
        lastCrash = Date.now();
        if (again) void showStatus("crashed");
        else openApp();
    });
    window.on("unresponsive", async () => {
        log.warn("window not responding");
        const { response } = await dialog.showMessageBox(window, {
            type: "warning",
            title: APP_NAME,
            message: "Dynarock Sales isn’t responding",
            detail: "You can wait, or reload it. Saved drafts are kept.",
            buttons: ["Wait", "Reload"],
            defaultId: 0,
            cancelId: 0,
        });
        if (response === 1 && !window.isDestroyed()) {
            contents.forcefullyCrashRenderer();
            contents.reload();
        }
    });
    window.on("minimize", () => {
        if (store.settings().minimizeToTray && tray) window.hide();
    });
    window.on("close", (event) => {
        if (isQuitting) return;
        if (store.settings().closeToTray && tray) {
            event.preventDefault();
            window.hide();
        } else {
            isQuitting = true;
            app.quit();
        }
    });
    window.on("session-end", () => {
        isQuitting = true;
    });
    window.on("closed", () => {
        mainWindow = undefined;
    });

    void showStatus("loading").then(openApp);
}

function badgeImage() {
    const size = 16;
    const pixels = Buffer.alloc(size * size * 4);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const distance = Math.hypot(x - 7.5, y - 7.5);
            const alpha = Math.max(0, Math.min(1, 7.5 - distance));
            const i = (y * size + x) * 4;
            pixels[i] = Math.round(0x2d * alpha);
            pixels[i + 1] = Math.round(0x4b * alpha);
            pixels[i + 2] = Math.round(0xe5 * alpha);
            pixels[i + 3] = Math.round(255 * alpha);
        }
    }
    return nativeImage.createFromBitmap(pixels, { width: size, height: size });
}

function refreshTray() {
    if (!tray) return;
    tray.setToolTip(unread ? `${APP_NAME}, ${unread} unread` : APP_NAME);
    tray.setContextMenu(
        Menu.buildFromTemplate([
            { label: unread ? `Open inbox (${unread} unread)` : "Open inbox", click: () => goTo("/inbox") },
            { label: "Write an email", click: () => command("compose") },
            { label: "Settings", click: () => goTo("/settings?s=desktop") },
            { type: "separator" },
            { label: `Quit ${APP_NAME}`, click: () => app.quit() },
        ]),
    );
}

function notify(input) {
    if (!store.settings().nativeNotifications || !Notification.isSupported()) return false;
    const text = (value, length) => (typeof value === "string" ? value.slice(0, length) : "");
    const target = inAppPath(input?.url);
    const notification = new Notification({
        title: text(input?.title, 120) || APP_NAME,
        body: text(input?.body, 300),
        icon,
        silent: input?.silent === true,
    });
    const forget = () => openNotifications.delete(notification);
    openNotifications.add(notification);
    if (openNotifications.size > 30) openNotifications.delete(openNotifications.values().next().value);
    notification.on("click", () => {
        forget();
        goTo(target);
    });
    notification.on("close", forget);
    notification.on("failed", (_event, error) => {
        forget();
        log.warn("notification failed", error);
    });
    notification.show();
    return true;
}

function handle(channel, action) {
    ipcMain.handle(channel, (event, value) => {
        if (!isTrusted(event)) throw new Error("Not allowed");
        return action(value);
    });
}

function registerBridge() {
    handle("dynarock:notify", notify);
    handle("dynarock:info", () => ({
        version: app.getVersion(),
        electron: process.versions.electron,
        platform: process.platform,
        packaged: app.isPackaged,
        settings: store.settings(),
        update: updates.state(),
    }));
    handle("dynarock:settings", (patch) => {
        const settings = store.update(patch);
        applyStartup();
        mainWindow?.webContents.setZoomFactor(settings.zoom);
        return settings;
    });
    handle("dynarock:check-updates", () => updates.check());
    handle("dynarock:install-update", () => updates.install());
    handle("dynarock:badge", (count) => {
        unread = Number.isInteger(count) && count > 0 ? Math.min(count, 9999) : 0;
        mainWindow?.setOverlayIcon(unread ? badgeImage() : null, unread ? `${unread} unread` : "");
        refreshTray();
    });
}

function start() {
    log = createLog(app.getPath("logs"));
    store = createStore(app.getPath("userData"));
    process.on("uncaughtException", (error) => log.error("uncaught", error));
    process.on("unhandledRejection", (error) => log.error("unhandled", error instanceof Error ? error : String(error)));
    icon = themedIcon();
    Menu.setApplicationMenu(null);
    session.defaultSession.setPermissionRequestHandler((contents, permission, allow) =>
        allow(isAppUrl(contents.getURL()) && ALLOWED_PERMISSIONS.has(permission)),
    );
    session.defaultSession.setPermissionCheckHandler(
        (_contents, permission, origin) => isAppUrl(origin) && ALLOWED_PERMISSIONS.has(permission),
    );
    updates = createUpdates({
        app,
        log,
        onChange: (state) => send("dynarock:update-state", state),
        beforeInstall: () => {
            isQuitting = true;
        },
    });
    registerBridge();
    tray = new Tray(trayImage());
    tray.on("click", showWindow);
    nativeTheme.on("updated", refreshIcons);
    refreshTray();
    applyStartup();
    const startHidden = process.argv.includes(HIDDEN_FLAG) && store.settings().startMinimized;
    createWindow(!startHidden);
    updates.start();
    powerMonitor.on("resume", () => {
        if (!statusShown) return;
        retryCount = 0;
        retryLater();
    });
    app.on("activate", showWindow);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
    app.on("second-instance", () => app.isReady() && showWindow());
    app.on("before-quit", () => {
        isQuitting = true;
    });
    app.on("window-all-closed", () => {
        if (isQuitting || !tray) app.quit();
    });
    void app.whenReady().then(start);
}
