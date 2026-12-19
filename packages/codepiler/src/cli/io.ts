/** Where the CLI writes, reads and copies: the process in main.ts, fakes in tests. */
export type Output = { write(text: string): unknown; isTTY?: boolean; columns?: number };

export type Io = {
    stdout: Output;
    stderr: Output;
    readStdin: () => Promise<string>;
    env: Record<string, string | undefined>;
    cwd: string;
    copy: (text: string) => Promise<void>;
};

/** A mistake in how the command was typed: shown with a pointer to --help. */
export class UsageError extends Error {}
