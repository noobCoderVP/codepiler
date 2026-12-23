// The app part of the YouTube film: see the cost of everything, narrow it to one file and its
// imports, then ask for a map of the whole project. See plans/7-youtube.md.

import {
    boxAround,
    buttonByText,
    checkboxFor,
    expectSelected,
    fileButton,
    menuItem,
    openZip,
    promptTokens,
    selectedBar,
    selectedCount,
    waitForText
} from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";
import { codepilerSourceZip } from "./lib/fixtures.mjs";

const TASK = "Map the architecture";

export const prepare = codepilerSourceZip;

export default async function youtube(page, recordedHand, mark, zip) {
    // the film plays a click sound on each of these
    let clicks = 0;
    const hand = {
        ...recordedHand,
        async click(...args) {
            await recordedHand.click(...args);
            await mark(`click${++clicks}`);
        }
    };

    await mark("open");
    await openZip(page, hand, zip);
    await sleep(900);

    await mark("all");
    await hand.click(await buttonByText(page, "Select all"), "Select all");
    // the count pauses on the old total before the worker finishes the new files
    await waitForText(page, "≈ 1\\d\\d,\\d{3} tokens");
    const allTokens = await promptTokens(page);
    const allFiles = await selectedCount(page);
    await mark("allDone", await boxAround(await selectedBar(page)), {
        files: allFiles,
        tokens: allTokens
    });
    await hand.moveTo(330, 560);
    await sleep(1800);

    await mark("clear");
    await hand.click(await buttonByText(page, "Clear"), "Clear");
    await sleep(300);
    await mark("search");
    await hand.click(await page.$('input[placeholder="Search files or folders"]'), "the search");
    await hand.type("read-github");
    await sleep(500);

    await mark("pick");
    await hand.click(await checkboxFor(page, "read-github.ts"), "the checkbox");
    await expectSelected(page, 1);
    await sleep(400);
    await mark("menu");
    await hand.click(await fileButton(page, "read-github.ts"), "read-github.ts", {
        button: "right"
    });
    await page.waitForSelector('[role="menu"]');
    await sleep(700);
    await mark("add", await boxAround(await page.$('[role="menu"]')));
    await hand.click(await menuItem(page, "Add its imports"), "Add its imports");
    await sleep(500);
    const fewTokens = await promptTokens(page);
    const fewFiles = await selectedCount(page);
    if (fewFiles < 3) throw new Error(`Only ${fewFiles} files after adding imports`);
    await mark("added", undefined, { files: fewFiles, tokens: fewTokens });
    await hand.click(await page.$('[aria-label="Clear search"]'), "Clear search");
    await hand.moveTo(330, 560);
    await sleep(2200);

    await mark("whole");
    await hand.click(await buttonByText(page, "Select all"), "Select all");
    await waitForText(page, "≈ 1\\d\\d,\\d{3} tokens");
    await sleep(300);
    await mark("tasks");
    await hand.click(await buttonByText(page, "Task presets"), "Task presets");
    await page.waitForSelector('[role="dialog"]');
    await sleep(500);
    // two buttons say "Task presets": the one behind the dialog, and this one
    const presets = await page.evaluateHandle(
        () =>
            [...document.querySelectorAll('[role="dialog"] button')].find(
                (b) => b.textContent.trim() === "Task presets"
            ) ?? null
    );
    await mark("dialog", await boxAround(await page.$('[role="dialog"]')));
    await hand.click(presets, "Task presets");
    await sleep(500);
    await mark("preset", await boxAround(await page.$('[role="menu"]')));
    await hand.click(await menuItem(page, TASK), TASK);
    await sleep(900);
    await mark("filled");
    await hand.click(await buttonByText(page, "Done"), "Done");
    await sleep(500);
    const total = await promptTokens(page);
    await mark("copy", undefined, { tokens: total });
    await hand.click(await buttonByText(page, "Copy prompt"), "Copy prompt");
    await waitForText(page, "Copied");
    await mark("copied");
    await sleep(2500);
}
