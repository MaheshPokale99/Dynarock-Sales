const fs = require("node:fs");
const path = require("node:path");

const MAX_BYTES = 1_000_000;

function createLog(directory) {
    const file = path.join(directory, "desktop.log");
    const write = (level, parts) => {
        const text = parts
            .filter((p) => p !== undefined)
            .map((p) => (p instanceof Error ? (p.stack ?? p.message) : typeof p === "string" ? p : JSON.stringify(p)))
            .join(" ");
        try {
            fs.mkdirSync(directory, { recursive: true });
            if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) fs.renameSync(file, `${file}.old`);
            fs.appendFileSync(file, `${new Date().toISOString()} ${level} ${text}\n`);
        } catch {
            return;
        }
    };
    return {
        info: (...parts) => write("info", parts),
        warn: (...parts) => write("warn", parts),
        error: (...parts) => write("error", parts),
    };
}

module.exports = { createLog };
