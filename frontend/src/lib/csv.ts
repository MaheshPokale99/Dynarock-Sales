export function parseCsv(text: string): string[][] {
    const source = text.replace(/^\uFEFF/, "");
    const firstLine = source.slice(0, source.search(/\r?\n|$/));
    const count = (ch: string) => firstLine.split(ch).length;
    const separator = [",", ";", "\t"].sort((a, b) => count(b) - count(a))[0]!;
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < source.length; i++) {
        const ch = source[i]!;
        if (quoted) {
            if (ch === '"' && source[i + 1] === '"') {
                cell += '"';
                i++;
            } else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"' && cell === "") quoted = true;
        else if (ch === separator) {
            row.push(cell);
            cell = "";
        } else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && source[i + 1] === "\n") i++;
            row.push(cell);
            rows.push(row);
            row = [];
            cell = "";
        } else cell += ch;
    }
    row.push(cell);
    rows.push(row);
    return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}
