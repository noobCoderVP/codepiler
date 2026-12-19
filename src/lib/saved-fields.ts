// Settings saved by an earlier version of the app may hold values this version no longer
// accepts: an option that was renamed, or a number outside today's range. Loading them as they
// are would put the app in a state its controls can't show or change.

/** For each field of a saved object, a check that its value is still valid. */
export type FieldChecks<T> = { [K in keyof T]-?: (value: unknown) => value is T[K] };

/**
 * The fields of `saved` that pass their check. Others are left out, so the caller's defaults
 * apply to them; anything that isn't an object gives no fields.
 */
export function validFields<T>(saved: unknown, checks: FieldChecks<T>): Partial<T> {
    if (typeof saved !== "object" || saved === null) return {};
    const fields: Partial<T> = {};
    for (const key of Object.keys(checks) as (keyof T)[]) {
        const value: unknown = (saved as Record<keyof T, unknown>)[key];
        if (checks[key](value)) fields[key] = value;
    }
    return fields;
}

export const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";

export const isString = (value: unknown): value is string => typeof value === "string";

export const isStringOrNull = (value: unknown): value is string | null =>
    value === null || typeof value === "string";

/** A check that passes only the listed values. */
export const isOneOf =
    <const V extends readonly (string | number)[]>(...options: V) =>
    (value: unknown): value is V[number] =>
        options.includes(value as V[number]);

/** A check that passes whole numbers from `min` to `max`. */
export const isIntegerIn =
    (min: number, max: number) =>
    (value: unknown): value is number =>
        Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
