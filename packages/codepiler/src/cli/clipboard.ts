import { spawn as nodeSpawn } from "node:child_process";

type Spawn = typeof nodeSpawn;

/** The commands to try, in order, for copying on `platform`. */
export function clipboardCommands(
    platform: string,
    env: Record<string, string | undefined>
): { command: string; args: string[] }[] {
    if (platform === "win32") return [{ command: "clip", args: [] }];
    if (platform === "darwin") return [{ command: "pbcopy", args: [] }];
    return [
        ...(env.WAYLAND_DISPLAY ? [{ command: "wl-copy", args: [] }] : []),
        { command: "xclip", args: ["-selection", "clipboard"] },
        { command: "xsel", args: ["--clipboard", "--input"] }
    ];
}

function tryCommand(spawn: Spawn, command: string, args: string[], input: Buffer) {
    return new Promise<boolean>((resolve) => {
        const child = spawn(command, args, { stdio: ["pipe", "ignore", "ignore"] });
        child.on("error", () => resolve(false));
        child.on("close", (code) => resolve(code === 0));
        // a command that doesn't exist closes its input before it's written
        child.stdin?.on("error", () => {});
        child.stdin?.end(input);
    });
}

/**
 * Copies `text` with the system's own command. The text goes on the command's stdin, never in
 * its arguments, which have size limits and need escaping.
 */
export async function copyToClipboard(
    text: string,
    {
        platform = process.platform as string,
        env = process.env as Record<string, string | undefined>,
        spawn = nodeSpawn
    } = {}
) {
    // clip reads UTF-16LE; given UTF-8 it garbles everything outside ASCII
    const input = Buffer.from(text, platform === "win32" ? "utf16le" : "utf8");
    for (const { command, args } of clipboardCommands(platform, env)) {
        if (await tryCommand(spawn, command, args, input)) return;
    }
    throw new Error(
        platform === "linux"
            ? "Couldn't copy: install xclip or wl-clipboard."
            : "Couldn't copy to the clipboard."
    );
}
