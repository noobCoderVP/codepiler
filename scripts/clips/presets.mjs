// Clip 4: an expert system prompt and a task, one click each. See plans/4-presets.md.

import { boxAround, buttonByText, menuItem, openSample, waitForText } from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";

const SYSTEM = "JavaScript / TypeScript";
const TASK = "Find and fix bugs";

export default async function presets(page, hand, mark) {
    await mark("open");
    await openSample(page, hand);
    await sleep(600);

    await mark("panel");
    await hand.click(await buttonByText(page, "System prompt"), "System prompt");
    await page.waitForSelector('[role="dialog"]');
    await sleep(500);
    await mark("dialog", await boxAround(await page.$('[role="dialog"]')));

    const length = (label) =>
        page.$eval(`[role="dialog"] textarea[aria-label="${label}"]`, (t) => t.value.length);

    await mark("system");
    await hand.click(await buttonByText(page, "Language presets"), "Language presets");
    await sleep(700);
    await hand.click(await menuItem(page, SYSTEM), SYSTEM);
    await sleep(900);
    if ((await length("System prompt")) < 1000) throw new Error("The system prompt didn't fill");

    await mark("task");
    // two buttons say "Task presets": the one behind the dialog, and this one
    const tasks = await page.evaluateHandle(
        () =>
            [...document.querySelectorAll('[role="dialog"] button')].find(
                (b) => b.textContent.trim() === "Task presets"
            ) ?? null
    );
    await hand.click(tasks, "Task presets");
    await sleep(700);
    await hand.click(await menuItem(page, TASK), TASK);
    await sleep(900);
    if ((await length("Task")) < 500) throw new Error("The task didn't fill");

    await mark("done");
    await hand.click(await buttonByText(page, "Done"), "Done");
    await waitForText(page, `System: ${SYSTEM}`);
    await mark("closed");
    // back to the top of the prompt, where the system prompt now comes before the code
    await hand.moveTo(900, 420);
    for (let i = 0; i < 45; i++) {
        await page.mouse.wheel({ deltaY: -120 });
        await sleep(25);
    }
    await sleep(2600);
}
