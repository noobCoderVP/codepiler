import { Io } from "../cli/io";

/** An Io that records what the CLI writes and copies. */
export function fakeIo(options: {
    cwd: string;
    stdin?: string;
    env?: Record<string, string>;
    copyFails?: boolean;
}) {
    const stdout: string[] = [];
    const stderr: string[] = [];
    const copied: string[] = [];
    const io: Io = {
        stdout: { write: (text: string) => stdout.push(text) },
        stderr: { write: (text: string) => stderr.push(text) },
        readStdin: async () => options.stdin ?? "",
        env: options.env ?? {},
        cwd: options.cwd,
        copy: async (text) => {
            if (options.copyFails) throw new Error("Couldn't copy: install xclip or wl-clipboard.");
            copied.push(text);
        }
    };
    return {
        io,
        stdout: () => stdout.join(""),
        stderr: () => stderr.join(""),
        copied
    };
}
