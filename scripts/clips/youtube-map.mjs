// The map part of the YouTube film: the page a model returned for the "Create an architecture diagram"
// task, exactly as it came. See plans/7-youtube.md.

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { sleep } from "./lib/cursor.mjs";

const PAGE = resolve(".clips", "youtube", "architecture.html");

export function prepare() {
    if (!existsSync(PAGE)) throw new Error(`Save the model's answer as ${PAGE} first`);
    return pathToFileURL(PAGE).href;
}

export default async function youtubeMap(page, hand, mark, url) {
    await page.goto(url);
    await page.evaluate(() => {
        const diagram = [...document.querySelectorAll("h2")].find((h) =>
            h.textContent.includes("diagram")
        );
        scrollTo({ top: diagram.getBoundingClientRect().top + scrollY - 60, behavior: "instant" });
    });
    await hand.moveTo(700, 640);
    await sleep(800);
    await mark("open");
    await sleep(4600);

    await mark("part");
    await hand.click(await page.$('g[aria-label^="Import pipeline"]'), "Import pipeline");
    await mark("click1");
    await hand.moveTo(330, 640);
    await sleep(4900);

    await mark("flow");
    const flow = await page.evaluateHandle(
        () =>
            [...document.querySelectorAll("button")].find((b) =>
                b.textContent.includes("Pick files and copy the prompt")
            ) ?? null
    );
    await hand.click(flow, "the flow button");
    await mark("click2");
    await sleep(4900);

    await mark("start");
    const link = await page.evaluateHandle(
        () =>
            [...document.querySelectorAll("nav a")].find(
                (a) => a.textContent.trim() === "Where to start"
            ) ?? null
    );
    await hand.click(link, "Where to start");
    await mark("click3");
    await sleep(900);
    await mark("landed");
    await sleep(4000);
}
