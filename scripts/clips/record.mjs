// A command-line script: console output is its interface.
/* eslint-disable no-console */

// Records the demo clips by driving the app in Chrome, then encodes each one as MP4 and GIF.
// See plans/ for what each clip shows.
//
// Usage: npm run build && npm start   (in another terminal)
//        npm run clips [clip...]      (default: every clip; BASE_URL, CHROME_PATH, THEME
//                                      and FFMPEG_PATH override the defaults; STILLS=1 also
//                                      saves a PNG at each step, for checking a run)
//
// For each clip it writes to .clips/:
//   <clip>.master.mp4  2560×1600, the source for the edited film (film.mjs)
//   <clip>.marks.json  when each step happened, in seconds of the video, and the box (in
//                      1280×800 page pixels) of what the step is about, for placing zooms
//   <clip>.mp4/.gif    the plain recording, small enough to share as is

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import { createHand, installCursor, sleep } from "./lib/cursor.mjs";
import { encode } from "./lib/encode.mjs";
import { startRecording } from "./lib/recorder.mjs";
import * as hero from "./hero.mjs";
import * as imports from "./imports.mjs";
import * as presets from "./presets.mjs";
import * as secrets from "./secrets.mjs";
import * as trim from "./trim.mjs";
import * as youtube from "./youtube.mjs";
import * as youtubeMap from "./youtube-map.mjs";

// A clip's default export runs its steps; `prepare`, if it has one, runs before recording and
// returns the project to open.
const CLIPS = { hero, trim, imports, presets, secrets, youtube, "youtube-map": youtubeMap };

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const THEME = process.env.THEME ?? "light";
const OUT = ".clips";
const VIEWPORT = { width: 1280, height: 800 };

const CHROME = {
    win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    linux: "/usr/bin/google-chrome"
};

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CLIPS);
for (const name of names) {
    if (!CLIPS[name])
        throw new Error(`No clip called "${name}". Clips: ${Object.keys(CLIPS).join(", ")}`);
}
mkdirSync(OUT, { recursive: true });

async function record(name) {
    const prepared = await CLIPS[name].prepare?.();
    // a fresh profile, so tabs, theme or a question saved by an earlier run don't show up
    const profile = join(tmpdir(), `codepiler-clips-${Date.now()}`);
    const browser = await puppeteer.launch({
        executablePath: process.env.CHROME_PATH ?? CHROME[process.platform],
        userDataDir: profile,
        // Headless Chrome only sends 1280×800 frames. A headed window gives full-size ones;
        // it sits off screen, and the flags stop Chrome from pausing paints for a window
        // it thinks nobody can see.
        headless: false,
        defaultViewport: null,
        args: [
            "--force-device-scale-factor=2",
            "--window-position=-4000,0",
            `--window-size=${VIEWPORT.width + 40},${VIEWPORT.height + 160}`,
            "--disable-backgrounding-occluded-windows",
            "--disable-renderer-backgrounding",
            "--disable-background-timer-throttling",
            "--disable-features=CalculateNativeWinOcclusion",
            "--hide-scrollbars",
            "--force-color-profile=srgb"
        ]
    });
    try {
        await browser
            .defaultBrowserContext()
            .overridePermissions(BASE, [
                "clipboard-read",
                "clipboard-write",
                "clipboard-sanitized-write"
            ]);
        const [page] = await browser.pages();
        await page.setViewport({ ...VIEWPORT, deviceScaleFactor: 2 });
        await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: THEME }]);
        await installCursor(page);
        await page.goto(`${BASE}/app`, { waitUntil: "networkidle0" });

        const base = join(OUT, THEME === "light" ? name : `${name}-${THEME}`);
        const recording = await startRecording(page, {
            width: VIEWPORT.width * 2,
            height: VIEWPORT.height * 2
        });

        const marks = {};
        /** Notes when a step happens, the box it's about and any numbers a caption quotes. */
        const mark = async (step, box, values) => {
            marks[step] = { t: Number(recording.now().toFixed(3)), ...(box && { box }), ...values };
            if (process.env.STILLS) await page.screenshot({ path: `${base}-${step}.png` });
        };

        const master = `${base}.master.mp4`;
        try {
            await CLIPS[name].default(page, createHand(page), mark, prepared);
            await sleep(500);
            await mark("stop");
        } finally {
            const frames = await recording.stop(master);
            console.log(`${name}: ${frames} frames → ${master}`);
        }
        writeFileSync(`${base}.marks.json`, JSON.stringify(marks, null, 4) + "\n");

        const sizes = encode(master, { mp4: `${base}.mp4`, gif: `${base}.gif` });
        const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
        console.log(`${name}: ${base}.mp4 (${mb(sizes.mp4)}), ${base}.gif (${mb(sizes.gif)})`);
        if (sizes.gif > 5 * 1024 * 1024) console.warn(`  the GIF is over 5 MB`);
    } finally {
        await browser.close();
        rmSync(profile, { recursive: true, force: true });
    }
}

for (const name of names) await record(name);
