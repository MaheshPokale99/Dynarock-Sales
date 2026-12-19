const { contextBridge, ipcRenderer } = require("electron");

const listen = (channel) => (listener) => {
    const handler = (_event, value) => listener(value);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld("dynarockDesktop", {
    notify: (input) => ipcRenderer.invoke("dynarock:notify", input),
    info: () => ipcRenderer.invoke("dynarock:info"),
    updateSettings: (patch) => ipcRenderer.invoke("dynarock:settings", patch),
    checkForUpdates: () => ipcRenderer.invoke("dynarock:check-updates"),
    installUpdate: () => ipcRenderer.invoke("dynarock:install-update"),
    setBadge: (count) => ipcRenderer.invoke("dynarock:badge", count),
    onNavigate: listen("dynarock:navigate"),
    onCommand: listen("dynarock:command"),
    onUpdateState: listen("dynarock:update-state"),
});
