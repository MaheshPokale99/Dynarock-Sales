import type { Context } from "hono";
import type { z } from "zod";
import { ValidationError } from "../errors/app-error.js";
import type { AppEnv } from "./app-env.js";

const toValidationError = (error: z.ZodError) =>
    new ValidationError(
        "Invalid request",
        error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
    const result = schema.safeParse(value);
    if (!result.success) throw toValidationError(result.error);
    return result.data;
}

export const parseParams = <T extends z.ZodType>(c: Context<AppEnv>, schema: T): z.infer<T> =>
    parse(schema, c.req.param());

export const parseQuery = <T extends z.ZodType>(c: Context<AppEnv>, schema: T): z.infer<T> =>
    parse(schema, c.req.query());

async function readJson(c: Context<AppEnv>): Promise<unknown> {
    try {
        return await c.req.json();
    } catch {
        throw new ValidationError("Request body must be valid JSON");
    }
}

/** Reads and validates the JSON body; malformed JSON is reported as a validation error. */
export async function parseBody<T extends z.ZodType>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
    return parse(schema, await readJson(c));
}

export async function parsePatch<T extends z.ZodObject>(c: Context<AppEnv>, schema: T): Promise<Partial<z.infer<T>>> {
    const raw = await readJson(c);
    const data = parse(schema.partial(), raw);
    const sent = new Set(Object.keys(raw as object));
    return Object.fromEntries(Object.entries(data).filter(([key]) => sent.has(key))) as Partial<z.infer<T>>;
}
