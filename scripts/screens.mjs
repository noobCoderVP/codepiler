// A command-line script: console output is its interface.
/* eslint-disable no-console */

// Screenshots of the site at phone, laptop and desktop sizes in both themes, for checking
// layout changes. It also prints how much of the window height the prompt editor gets.
//
// Usage: npm run build && npm start   (in another terminal)
//        npm run screens              (BASE_URL and CHROME_PATH override the defaults)

import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = ".screens";

const CHROME = {
    win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    linux: "/usr/bin/google-chrome"
};

const SIZES = [
    { name: "desktop", width: 1440, height: 900 },
    { name: "laptop", width: 1280, height: 720 },
    { name: "phone", width: 390, height: 844 }
];

mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH ?? CHROME[process.platform],
    // a fresh profile, so settings saved in one run don't leak into the next
    userDataDir: join(tmpdir(), `codepiler-screens-${Date.now()}`),
    headless: true
});

async function open(size, theme, path) {
    const page = await browser.newPage();
    await page.setViewport({ width: size.width, height: size.height });
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }]);
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    return page;
}

for (const size of SIZES) {
    for (const theme of ["light", "dark"]) {
        const tag = `${size.name}-${theme}`;

        const home = await open(size, theme, "/");
        await home.screenshot({ path: `${OUT}/home-${tag}.png`, fullPage: true });
        await home.close();

        const app = await open(size, theme, "/app");
        await app.screenshot({ path: `${OUT}/app-empty-${tag}.png` });

        await app.evaluate(() =>
            [...document.querySelectorAll("button")]
                .find((b) => b.textContent.trim() === "Try a sample project")
                ?.click()
        );
        await app.waitForSelector(".monaco-editor", { visible: true, timeout: 30000 });
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await app.screenshot({ path: `${OUT}/app-loaded-${tag}.png` });

        const ratio = await app.evaluate(
            () =>
                document.querySelector(".monaco-editor").getBoundingClientRect().height /
                window.innerHeight
        );
        console.log(`${tag.padEnd(14)} editor ${(ratio * 100).toFixed(0)}% of the window`);
        await app.close();
    }
}

await browser.close();
console.log(`Screenshots saved in ${OUT}/`);
