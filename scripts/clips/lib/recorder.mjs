// Records a page at its full device resolution. Puppeteer's own page.screencast() asks
// Chrome for frames without a size, and Chrome sends them at CSS-pixel size (1280×800 for
// our viewport): too soft to zoom into. Asking for the size directly, from a headed window
// started with --force-device-scale-factor=2, gets 2560×1600 frames.

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";

/**
 * Starts capturing frames. `now()` gives seconds since the first frame, on the same clock
 * as the video, so steps can be marked at the moment they show. `stop(path)` writes an
 * all-but-lossless MP4 at a constant 30 fps.
 */
export async function startRecording(page, { width, height }) {
    const client = await page.createCDPSession();
    const frames = [];

    client.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
        frames.push({ data: Buffer.from(data, "base64"), at: metadata.timestamp });
        // Chrome sends the next frame only once this one is acknowledged
        void client.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });

    const first = new Promise((resolve) => client.once("Page.screencastFrame", resolve));
    await client.send("Page.startScreencast", {
        format: "jpeg",
        quality: 95,
        maxWidth: width,
        maxHeight: height
    });
    await first;
    const start = frames[0].at;

    return {
        now: () => Date.now() / 1000 - start,

        async stop(path) {
            await client.send("Page.stopScreencast");
            await client.detach();

            // each frame lasts until the next one arrives: Chrome only sends a frame when
            // something on the page changed
            const dir = mkdtempSync(join(tmpdir(), "codepiler-frames-"));
            try {
                const list = ["ffconcat version 1.0"];
                frames.forEach((frame, i) => {
                    const name = `f${String(i).padStart(5, "0")}.jpg`;
                    writeFileSync(join(dir, name), frame.data);
                    const next = frames[i + 1]?.at ?? frame.at + 0.5;
                    list.push(`file ${name}`, `duration ${(next - frame.at).toFixed(4)}`);
                });
                // the concat demuxer ignores the last entry's duration unless it's listed twice
                list.push(`file f${String(frames.length - 1).padStart(5, "0")}.jpg`);
                writeFileSync(join(dir, "frames.txt"), list.join("\n"));

                execFileSync(
                    FFMPEG,
                    [
                        "-y",
                        "-loglevel",
                        "error",
                        "-f",
                        "concat",
                        "-safe",
                        "0",
                        "-i",
                        join(dir, "frames.txt"),
                        "-vf",
                        `fps=30,scale=${width}:${height}`,
                        "-c:v",
                        "libx264",
                        "-crf",
                        "12",
                        "-preset",
                        "slow",
                        // a keyframe every second, so the video editor can seek it quickly
                        "-g",
                        "30",
                        "-pix_fmt",
                        "yuv420p",
                        path
                    ],
                    { stdio: "inherit" }
                );
            } finally {
                rmSync(dir, { recursive: true, force: true });
            }
            return frames.length;
        }
    };
}
