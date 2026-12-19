"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/common/option-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useImportContacts } from "@/hooks/use-contacts";
import { errorMessage, type ContactRole, type ImportResult, type ImportRow } from "@/lib/api";
import { parseCsv } from "@/lib/csv";
import { CONTACT_ROLE_LABELS } from "@/lib/labels";
import { isEmail } from "@/lib/mail-format";
import { cn } from "@/lib/utils";

const SKIP = "skip";
const BATCH = 250;
const MAX_ROWS = 10_000;

type FieldKey = keyof ImportRow;

const FIELDS: { key: FieldKey; label: string; match: RegExp; max: number }[] = [
    { key: "email", label: "Email", match: /e-?mail/i, max: 254 },
    { key: "designation", label: "Designation", match: /designation|job|title|position/i, max: 120 },
    {
        key: "college",
        label: "College",
        match: /college|university|institut|organi[sz]ation|company|school/i,
        max: 200,
    },
    { key: "phone", label: "Phone", match: /phone|mobile|whatsapp|contact (no|num)/i, max: 40 },
    { key: "city", label: "City", match: /city|location|town/i, max: 100 },
    { key: "role", label: "Role", match: /^role$/i, max: 40 },
    { key: "tags", label: "Tags", match: /tag|label/i, max: 400 },
    { key: "notes", label: "Notes", match: /note|remark|comment/i, max: 2000 },
    { key: "name", label: "Name", match: /name|contact/i, max: 120 },
];

const ROLES = new Map<string, ContactRole>(
    Object.entries(CONTACT_ROLE_LABELS).flatMap(([value, label]) => [
        [value.toLowerCase(), value as ContactRole],
        [label.toLowerCase(), value as ContactRole],
    ]),
);

function guess(headers: string[]): (FieldKey | typeof SKIP)[] {
    const used = new Set<FieldKey>();
    return headers.map((h) => {
        const field = FIELDS.find((f) => !used.has(f.key) && f.match.test(h));
        if (!field) return SKIP;
        used.add(field.key);
        return field.key;
    });
}

function toRow(cells: string[], mapping: (FieldKey | typeof SKIP)[]): ImportRow {
    const row: ImportRow = { email: "" };
    mapping.forEach((key, i) => {
        const field = FIELDS.find((f) => f.key === key);
        const value = (cells[i] ?? "").slice(0, field?.max);
        if (!field || !value) return;
        if (field.key === "tags")
            row.tags = value
                .split(/[,;|]/)
                .map((t) => t.trim().slice(0, 40))
                .filter(Boolean)
                .slice(0, 20);
        else if (field.key === "role") row.role = ROLES.get(value.toLowerCase());
        else row[field.key] = field.key === "email" ? value.replace(/^mailto:/i, "").toLowerCase() : value;
    });
    return row;
}

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-3xl">
                {open && <ImportSteps onClose={() => onOpenChange(false)} />}
            </DialogContent>
        </Dialog>
    );
}

function ImportSteps({ onClose }: { onClose: () => void }) {
    const importer = useImportContacts();
    const picker = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<{ name: string; headers: string[]; rows: string[][] } | null>(null);
    const [mapping, setMapping] = useState<(FieldKey | typeof SKIP)[]>([]);
    const [updateExisting, setUpdateExisting] = useState(false);
    const [createColleges, setCreateColleges] = useState(true);
    const [progress, setProgress] = useState<number | null>(null);
    const [result, setResult] = useState<ImportResult | null>(null);
    const [over, setOver] = useState(false);

    const read = async (next: File | undefined) => {
        if (!next) return;
        const [headers, ...rows] = parseCsv(await next.text());
        if (!headers || rows.length === 0) {
            toast.error("That file has no rows", { description: "Save the sheet as CSV with a header row." });
            return;
        }
        if (rows.length > MAX_ROWS) {
            toast.error(`Import up to ${MAX_ROWS.toLocaleString("en-IN")} rows at a time`);
            return;
        }
        setFile({ name: next.name, headers, rows });
        setMapping(guess(headers));
    };

    const parsed = file ? file.rows.map((r) => toRow(r, mapping)) : [];
    const seen = new Set<string>();
    const valid = parsed.filter((r) => isEmail(r.email) && !seen.has(r.email) && seen.add(r.email));
    const invalid = parsed.filter((r) => !isEmail(r.email)).length;
    const repeated = parsed.length - valid.length - invalid;

    const run = async () => {
        const total: ImportResult = { created: 0, updated: 0, skipped: 0, collegesCreated: 0, errors: [] };
        setProgress(0);
        try {
            for (let i = 0; i < valid.length; i += BATCH) {
                const r = await importer.mutateAsync({
                    rows: valid.slice(i, i + BATCH),
                    updateExisting,
                    createColleges,
                });
                total.created += r.created;
                total.updated += r.updated;
                total.skipped += r.skipped;
                total.collegesCreated += r.collegesCreated;
                total.errors.push(...r.errors);
                setProgress(Math.min(100, Math.round(((i + BATCH) / valid.length) * 100)));
            }
            setResult(total);
        } catch (e) {
            toast.error("The import stopped", {
                description: `${total.created} added before that. ${errorMessage(e)} You can run the same file again safely.`,
            });
        } finally {
            setProgress(null);
        }
    };

    if (result) {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>Import finished</DialogTitle>
                    <DialogDescription>{file?.name}</DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                        ["Added", result.created],
                        ["Updated", result.updated],
                        ["Already there", result.skipped],
                        ["Colleges added", result.collegesCreated],
                    ].map(([label, value]) => (
                        <div key={label} className="rounded-lg border px-3 py-2">
                            <dt className="text-xs text-muted-foreground">{label}</dt>
                            <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                        </div>
                    ))}
                </dl>
                {result.errors.length > 0 && (
                    <Alert variant="destructive">
                        <AlertTitle>{result.errors.length} rows had problems</AlertTitle>
                        <AlertDescription>{result.errors.slice(0, 5).join(" ")}</AlertDescription>
                    </Alert>
                )}
                <DialogFooter>
                    <Button onClick={onClose}>Done</Button>
                </DialogFooter>
            </>
        );
    }

    return (
        <>
            <DialogHeader>
                <DialogTitle>Import contacts</DialogTitle>
                <DialogDescription>
                    {file
                        ? "Check which column goes where. Nothing is emailed to anyone."
                        : "Export your sheet as CSV. The first row should hold the column names."}
                </DialogDescription>
            </DialogHeader>
            <input
                ref={picker}
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                aria-label="Choose a CSV file"
                onChange={(e) => {
                    void read(e.target.files?.[0]);
                    e.target.value = "";
                }}
            />
            {!file ? (
                <button
                    type="button"
                    onClick={() => picker.current?.click()}
                    onDragOver={(e) => {
                        e.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setOver(false);
                        void read(e.dataTransfer.files[0]);
                    }}
                    className={cn(
                        "flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 py-12 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring",
                        over && "border-info bg-selected",
                    )}
                >
                    <Upload className="size-6 text-muted-foreground" aria-hidden />
                    <span className="font-medium">Choose a CSV file or drop it here</span>
                    <span className="text-muted-foreground">Only the email column is required</span>
                </button>
            ) : (
                <>
                    <div className="flex items-center gap-2 text-sm">
                        <FileSpreadsheet className="size-4 text-info" aria-hidden />
                        <span className="truncate font-medium">{file.name}</span>
                        <span className="text-muted-foreground">{file.rows.length} rows</span>
                        <Button
                            variant="link"
                            size="xs"
                            onClick={() => picker.current?.click()}
                            disabled={progress !== null}
                        >
                            Change file
                        </Button>
                    </div>
                    <div className="max-h-72 overflow-auto rounded-lg border">
                        <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-muted text-left text-xs">
                                <tr>
                                    <th className="px-3 py-2 font-medium">Column in your file</th>
                                    <th className="px-3 py-2 font-medium">Example</th>
                                    <th className="px-3 py-2 font-medium">Goes to</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {file.headers.map((h, i) => (
                                    <tr key={i}>
                                        <td className="max-w-40 truncate px-3 py-1.5">{h || `Column ${i + 1}`}</td>
                                        <td className="max-w-52 truncate px-3 py-1.5 text-muted-foreground">
                                            {file.rows.find((r) => r[i])?.[i]}
                                        </td>
                                        <td className="px-3 py-1.5">
                                            <OptionSelect
                                                label={`Field for ${h}`}
                                                size="sm"
                                                className="w-36"
                                                value={mapping[i] ?? SKIP}
                                                onChange={(v) =>
                                                    setMapping((m) =>
                                                        m.map((old, j) =>
                                                            j === i ? v : old === v && v !== SKIP ? SKIP : old,
                                                        ),
                                                    )
                                                }
                                                options={[
                                                    { value: SKIP, label: "Don’t import" },
                                                    ...FIELDS.map((f) => ({ value: f.key, label: f.label })),
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="space-y-2 text-sm">
                        <label className="flex items-center gap-2">
                            <Checkbox checked={createColleges} onCheckedChange={(v) => setCreateColleges(Boolean(v))} />
                            Add colleges that aren’t in the list yet
                        </label>
                        <label className="flex items-center gap-2">
                            <Checkbox checked={updateExisting} onCheckedChange={(v) => setUpdateExisting(Boolean(v))} />
                            Fill in details for contacts that already exist
                        </label>
                    </div>
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        {mapping.includes("email")
                            ? [
                                  `${valid.length} contact${valid.length === 1 ? "" : "s"} ready to import`,
                                  invalid ? `${invalid} without a valid email` : "",
                                  repeated ? `${repeated} repeated` : "",
                              ]
                                  .filter(Boolean)
                                  .join(", ")
                            : "Choose which column holds the email address."}
                    </p>
                    {progress !== null && <Progress value={progress} aria-label="Import progress" />}
                </>
            )}
            <DialogFooter>
                <DialogClose render={<Button variant="outline" disabled={progress !== null} />}>Cancel</DialogClose>
                {file && (
                    <Button onClick={() => void run()} disabled={valid.length === 0 || progress !== null}>
                        {progress !== null ? `Importing ${progress}%` : `Import ${valid.length}`}
                    </Button>
                )}
            </DialogFooter>
        </>
    );
}
