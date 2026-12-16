import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The sample project in fixtures/, absolute. */
export const SAMPLE = fileURLToPath(new URL("../../fixtures/sample", import.meta.url));

/**
 * The sample project, with its .gitignore'd file in place: git doesn't keep that file, since
 * the fixture's own .gitignore names it, so a fresh clone lacks it.
 */
export function sampleProject() {
    const generated = `${SAMPLE}/generated`;
    if (!existsSync(`${generated}/out.ts`)) {
        mkdirSync(generated, { recursive: true });
        writeFileSync(`${generated}/out.ts`, "export const generated = true;\n");
    }
    return SAMPLE;
}
