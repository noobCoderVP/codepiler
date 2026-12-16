import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { clipboardCommands, copyToClipboard } from "./clipboard";

/** A spawn whose commands exist only if named in `existing`; records what each was given. */
function fakeSpawn(existing: string[]) {
    const calls: { command: string; args: string[]; input?: Buffer }[] = [];
    const spawn = (command: string, args: string[]) => {
        const call: (typeof calls)[number] = { command, args };
        calls.push(call);
        const child = new EventEmitter() as EventEmitter & {
            stdin: EventEmitter & { end(b: Buffer): void };
        };
        child.stdin = Object.assign(new EventEmitter(), {
            end: (input: Buffer) => {
                call.input = input;
                setTimeout(() =>
                    existing.includes(command)
                        ? child.emit("close", 0)
                        : child.emit(
                              "error",
                              Object.assign(new Error("ENOENT"), { code: "ENOENT" })
                          )
                );
            }
        });
        return child;
    };
    return { calls, spawn: spawn as never };
}

describe("clipboard", () => {
    it("picks the system's command", () => {
        expect(clipboardCommands("win32", {}).map((c) => c.command)).toEqual(["clip"]);
        expect(clipboardCommands("darwin", {}).map((c) => c.command)).toEqual(["pbcopy"]);
        expect(clipboardCommands("linux", {}).map((c) => c.command)).toEqual(["xclip", "xsel"]);
        expect(clipboardCommands("linux", { WAYLAND_DISPLAY: "wayland-0" })[0].command).toBe(
            "wl-copy"
        );
    });

    it("sends UTF-16LE to clip, so text outside ASCII survives", async () => {
        const { calls, spawn } = fakeSpawn(["clip"]);
        await copyToClipboard("héllo ✔", { platform: "win32", env: {}, spawn });
        expect(calls[0].input).toEqual(Buffer.from("héllo ✔", "utf16le"));
        expect(calls[0].input?.subarray(0, 2)).not.toEqual(Buffer.from([0xff, 0xfe]));
    });

    it("tries the next command when one is missing", async () => {
        const { calls, spawn } = fakeSpawn(["xsel"]);
        await copyToClipboard("hi", { platform: "linux", env: {}, spawn });
        expect(calls.map((c) => c.command)).toEqual(["xclip", "xsel"]);
        expect(calls[1].input?.toString("utf8")).toBe("hi");
    });

    it("says what to install when nothing can copy", async () => {
        const { spawn } = fakeSpawn([]);
        await expect(copyToClipboard("hi", { platform: "linux", env: {}, spawn })).rejects.toThrow(
            "Couldn't copy: install xclip or wl-clipboard."
        );
        await expect(copyToClipboard("hi", { platform: "darwin", env: {}, spawn })).rejects.toThrow(
            "Couldn't copy to the clipboard."
        );
    });
});
