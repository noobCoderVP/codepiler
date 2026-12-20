// Turns a full-resolution recording (or a rendered film) into the files the README and the
// npm page use.

import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";

const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";

function ffmpeg(args) {
    execFileSync(FFMPEG, ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
}

/** Writes an MP4 and a looping GIF from `source` and returns their sizes in bytes. */
export function encode(source, { mp4, gif, mp4Width = 1280, gifWidth = 880, gifFps = 15 }) {
    // yuv420p and even dimensions, or Safari and some GitHub viewers won't play it
    ffmpeg([
        "-i",
        source,
        "-vf",
        `fps=30,scale=${mp4Width}:-2:flags=lanczos`,
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "-an",
        mp4
    ]);

    encodeGif(source, gif, { width: gifWidth, fps: gifFps });

    return { mp4: statSync(mp4).size, gif: statSync(gif).size };
}

/** Writes a looping GIF. Fewer colours and a higher `dither` scale make a smaller file. */
export function encodeGif(source, gif, { width, fps, colors = 128, dither = 4 }) {
    // one palette for the whole clip keeps colours steady from frame to frame; diff mode
    // spends it on the parts that change, which keeps the file small
    ffmpeg([
        "-i",
        source,
        "-filter_complex",
        `fps=${fps},scale=${width}:-1:flags=lanczos,split[a][b];` +
            `[a]palettegen=max_colors=${colors}:stats_mode=diff[p];` +
            `[b][p]paletteuse=dither=bayer:bayer_scale=${dither}:diff_mode=rectangle`,
        "-loop",
        "0",
        gif
    ]);
}
