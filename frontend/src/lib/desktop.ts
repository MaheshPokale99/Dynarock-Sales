export interface DesktopSettings {
    launchOnStartup: boolean;
    startMinimized: boolean;
    minimizeToTray: boolean;
    closeToTray: boolean;
    rememberWindow: boolean;
    nativeNotifications: boolean;
    zoom: number;
}

export interface DesktopUpdateState {
    status: "unsupported" | "idle" | "checking" | "current" | "available" | "downloading" | "ready" | "error";
    version?: string;
    percent?: number;
    message?: string;
}

export interface DesktopInfo {
    version: string;
    electron: string;
    platform: string;
    packaged: boolean;
    settings: DesktopSettings;
    update: DesktopUpdateState;
}

interface DesktopBridge {
    notify(input: { title: string; body: string; url: string; silent?: boolean }): Promise<boolean>;
    info?(): Promise<DesktopInfo>;
    updateSettings?(patch: Partial<DesktopSettings>): Promise<DesktopSettings>;
    checkForUpdates?(): Promise<DesktopUpdateState>;
    installUpdate?(): Promise<void>;
    setBadge?(count: number): Promise<void>;
    onNavigate?(listener: (path: string) => void): () => void;
    onCommand?(listener: (command: string) => void): () => void;
    onUpdateState?(listener: (state: DesktopUpdateState) => void): () => void;
}

declare global {
    interface Window {
        dynarockDesktop?: DesktopBridge;
    }
}

export const desktop = () => (typeof window === "undefined" ? undefined : window.dynarockDesktop);
