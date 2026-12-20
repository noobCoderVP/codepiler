// Clip 2: find the files that cost the most and drop them. See plans/2-trim.md.

import {
    buttonByText,
    checkboxFor,
    menuItem,
    openZip,
    promptTokens,
    selectedCount,
    waitForText
} from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";
import { codepilerZip } from "./lib/fixtures.mjs";

const HEAVIEST = "src/lib/prompt-presets.ts";

export const prepare = codepilerZip;

export default async function trim(page, hand, mark, zip) {
    await mark("open");
    await openZip(page, hand, zip);
    await sleep(500);

    await mark("all");
    await hand.click(await buttonByText(page, "Select all"), "Select all");
    const before = { files: await selectedCount(page), tokens: await promptTokens(page) };
    await mark("total", null, before);
    await sleep(300);

    await mark("bysize");
    await hand.click(await buttonByText(page, "By size"), "By size");
    await page.waitForSelector(`button[title^="Open ${HEAVIEST} ("]`);
    await sleep(1500);

    await mark("range");
    await hand.click(
        await page.$('button[title="Show only files within a token range"]'),
        "the token range menu"
    );
    await sleep(600);
    await hand.click(await menuItem(page, "Custom range"), "Custom range…");
    await sleep(300);
    await hand.click(await page.$('input[placeholder="0"]'), "Min tokens");
    await hand.type("4k");
    await waitForText(page, "Showing \\d+ of");
    await sleep(1000);

    await mark("drop");
    await hand.click(await buttonByText(page, "Deselect shown"), "Deselect shown");
    // the buttons shift when Undo appears, so don't leave the pointer on the wrong one
    await hand.moveTo(150, 700);
    await sleep(500);
    const checked = await page.evaluate(
        (box) => box.getAttribute("aria-checked"),
        await checkboxFor(page, HEAVIEST)
    );
    if (checked !== "false") throw new Error(`${HEAVIEST} is still selected`);

    const after = { files: await selectedCount(page), tokens: await promptTokens(page) };
    if (after.tokens > before.tokens * 0.75) throw new Error("Dropping the files saved too little");
    await mark("after", null, { ...after, dropped: before.files - after.files });
    await sleep(2600);
}
