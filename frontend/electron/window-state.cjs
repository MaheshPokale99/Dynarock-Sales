const PREFERRED = { width: 1440, height: 920 };
const MINIMUM = { width: 860, height: 520 };
const VISIBLE_EDGE = 120;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

function overlap(bounds, area) {
    const width = Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
    const height = Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
    return width > 0 && height > 0 ? { width, height } : { width: 0, height: 0 };
}

const minimumFor = (area) => ({
    minWidth: Math.min(MINIMUM.width, area.width),
    minHeight: Math.min(MINIMUM.height, area.height),
});

function initialBounds(screen, saved) {
    const usable = saved && [saved.x, saved.y, saved.width, saved.height].every(isNumber);
    if (usable) {
        const bounds = { x: saved.x, y: saved.y, width: saved.width, height: saved.height };
        const area = screen.getDisplayMatching(bounds).workArea;
        const seen = overlap(bounds, area);
        if (seen.width >= VISIBLE_EDGE && seen.height >= VISIBLE_EDGE) {
            const minimum = minimumFor(area);
            const width = Math.max(minimum.minWidth, Math.min(bounds.width, area.width));
            const height = Math.max(minimum.minHeight, Math.min(bounds.height, area.height));
            return {
                ...minimum,
                width,
                height,
                x: Math.round(Math.min(Math.max(bounds.x, area.x), area.x + area.width - width)),
                y: Math.round(Math.min(Math.max(bounds.y, area.y), area.y + area.height - height)),
                maximized: saved.maximized === true,
            };
        }
    }
    const area = screen.getPrimaryDisplay().workArea;
    const width = Math.min(PREFERRED.width, area.width);
    const height = Math.min(PREFERRED.height, area.height);
    return {
        ...minimumFor(area),
        width,
        height,
        x: Math.round(area.x + (area.width - width) / 2),
        y: Math.round(area.y + (area.height - height) / 2),
        maximized: area.width <= PREFERRED.width || area.height <= PREFERRED.height,
    };
}

function trackWindow(window, save) {
    let timer;
    const write = () => {
        clearTimeout(timer);
        if (window.isDestroyed() || window.isMinimized() || window.isFullScreen()) return;
        save({ ...window.getNormalBounds(), maximized: window.isMaximized() });
    };
    const later = () => {
        clearTimeout(timer);
        timer = setTimeout(write, 500);
    };
    for (const event of ["resize", "move", "maximize", "unmaximize"]) window.on(event, later);
    window.on("close", write);
    window.on("closed", () => clearTimeout(timer));
}

module.exports = { initialBounds, trackWindow };
