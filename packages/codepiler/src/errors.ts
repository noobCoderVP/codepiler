import type { Skipped } from "./options";

export type CodepilerErrorCode =
    | "NO_FILES"
    | "BAD_SOURCE"
    | "MIXED_SOURCES"
    | "BAD_OPTION"
    | "UNKNOWN_MODEL"
    | "GITHUB"
    | "ABORTED";

/** A failure whose message is written for the person who ran the command or the script. */
export class CodepilerError extends Error {
    readonly code: CodepilerErrorCode;
    /** For NO_FILES: every file that was left out and why, so it can be shown. */
    readonly skipped?: Skipped[];

    constructor(
        code: CodepilerErrorCode,
        message: string,
        options?: { cause?: unknown; skipped?: Skipped[] }
    ) {
        super(message, { cause: options?.cause });
        this.name = "CodepilerError";
        this.code = code;
        this.skipped = options?.skipped;
    }
}
