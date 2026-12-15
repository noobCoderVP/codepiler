/**
 * Panel sizes saved as JSON, if they still fit the panels `ids`: one percentage from 0 to 100
 * for each id, and nothing else. Anything else gives null, so the default sizes are used.
 *
 * The panel library throws on a layout with a different number of panels, and it reads the
 * sizes in order rather than by id, so the result lists them in the order of `ids`.
 */
export function parseSavedLayout(
    json: string | null,
    ids: readonly string[]
): Record<string, number> | null {
    let saved: unknown;
    try {
        saved = JSON.parse(json ?? "null");
    } catch {
        return null;
    }
    if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return null;
    if (Object.keys(saved).length !== ids.length) return null;

    const layout: Record<string, number> = {};
    for (const id of ids) {
        const size: unknown = (saved as Record<string, unknown>)[id];
        if (typeof size !== "number" || !(size >= 0 && size <= 100)) return null;
        layout[id] = size;
    }
    return layout;
}
