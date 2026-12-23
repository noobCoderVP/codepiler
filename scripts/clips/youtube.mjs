// The app part of the YouTube film: drop the file that costs the most, narrow the project to one
// file and the files around it, ask a question, then ask for an architecture diagram. See plans/7-youtube.md.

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

const TASK = "Create an architecture diagram";
const HEAVIEST = "src/lib/prompt-presets.ts";
// the question the measured answers in the film were given
const QUESTION =
    "Importing a project from a GitHub link fails. What can make it fail, and what does the user see in each case?";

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
    await sleep(400);

    await mark("bysize");
    await hand.click(await buttonByText(page, "By size"), "By size");
    await page.waitForSelector(`button[title^="Open ${HEAVIEST} ("]`);
    await mark("sorted");
    await hand.moveTo(330, 470);
    await sleep(2800);
    await mark("drop", await boxAround(await fileButton(page, HEAVIEST)));
    await hand.click(await checkboxFor(page, HEAVIEST), "the heaviest file's checkbox");
    await expectSelected(page, allFiles - 1);
    // the count keeps the old total until the worker has the new one
    await sleep(600);
    const lighter = await promptTokens(page);
    if (lighter >= allTokens) throw new Error("Dropping the heaviest file saved nothing");
    await mark("dropped", undefined, { files: allFiles - 1, tokens: lighter });
    await hand.moveTo(330, 470);
    await sleep(2400);

    await mark("clear");
    await hand.click(await buttonByText(page, "Clear"), "Clear");
    await hand.click(await buttonByText(page, "Tree"), "Tree");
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
    await expectSelected(page, 4);
    await mark("imported");
    await hand.click(await fileButton(page, "read-github.ts"), "read-github.ts", {
        button: "right"
    });
    await page.waitForSelector('[role="menu"]');
    await sleep(500);
    await mark("users");
    await hand.click(await menuItem(page, "Add files that use it"), "Add files that use it");
    await sleep(500);
    const fewTokens = await promptTokens(page);
    const fewFiles = await selectedCount(page);
    // the measured answers in the film came from exactly these five files
    if (fewFiles !== 5) throw new Error(`Expected 5 files, found ${fewFiles}`);
    await mark("added", undefined, { files: fewFiles, tokens: fewTokens });
    await hand.click(await page.$('[aria-label="Clear search"]'), "Clear search");
    await hand.moveTo(330, 560);
    await sleep(1800);

    await mark("ask");
    await hand.click(
        await page.$('textarea[placeholder^="What do you want to ask"]'),
        "the question"
    );
    await hand.type(QUESTION);
    await sleep(500);
    await mark("send");
    await hand.click(await buttonByText(page, "Copy prompt"), "Copy prompt");
    await waitForText(page, "Copied");
    // focus back in the question, for clearing it below
    await page.focus('textarea[placeholder^="What do you want to ask"]');
    await mark("sent");
    await sleep(2200);
    // the task that comes next takes the question's place; the film cuts this part
    await page.keyboard.down("Control");
    await page.keyboard.press("a");
    await page.keyboard.up("Control");
    await page.keyboard.press("Backspace");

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
