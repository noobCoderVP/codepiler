// Clip 1: import the sample project, pick three files, ask a question, copy the prompt.
// The timings it aims for are in plans/1-hero.md; the marks it writes place the film's zooms and
// captions (films/hero/).

import { boxAround, buttonByText, checkboxFor, expectSelected, selectedBar } from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";

const FILES = ["todo-service.ts", "todos.ts", "types.ts"];
const QUESTION = "Why does toggling a todo that doesn't exist crash the server?";

export default async function hero(page, hand, mark) {
    await page.waitForFunction(
        () =>
            [...document.querySelectorAll("button")].some((b) =>
                b.textContent.includes("Try a sample project")
            ),
        { timeout: 30000 }
    );
    await sleep(600);

    await mark("open");
    await hand.click(await buttonByText(page, "Try a sample project"), "Try a sample project");
    await page.waitForSelector(`button[title^="Open ${FILES[0]} ("]`, {
        visible: true,
        timeout: 30000
    });
    // token counts arrive from a worker a moment after the tree
    await page.waitForFunction(() => /\d+ selected/.test(document.body.innerText), {
        timeout: 30000
    });
    await mark(
        "tree",
        await boxAround(
            await buttonByText(page, "Clear"),
            await page.$('button[title^="Open todo-service.test.ts ("]'),
            await selectedBar(page)
        )
    );
    await sleep(1100);

    await mark("clear");
    await hand.click(await buttonByText(page, "Clear"), "the Clear button");
    await sleep(700);

    await mark("pick");
    for (const name of FILES) {
        await hand.click(await checkboxFor(page, name), `the checkbox for ${name}`);
        await sleep(380);
    }
    await expectSelected(page, FILES.length);

    await mark("ask", await boxAround(await page.$('[data-tour="question"]')));
    await hand.click(
        await page.$('textarea[placeholder^="What do you want to ask"]'),
        "the question box"
    );
    await sleep(250);
    await hand.type(QUESTION);
    await sleep(500);

    // rest the pointer on Copy so the shortcut's effect shows right under it
    await mark("copy");
    await hand.hover(await buttonByText(page, "Copy prompt"), "the Copy prompt button");
    await sleep(300);
    await page.keyboard.down("Control");
    await page.keyboard.press("Enter");
    await page.keyboard.up("Control");
    await page.waitForFunction(
        () =>
            [...document.querySelectorAll("button")].some(
                (b) => b.textContent.trim() === "Copied!"
            ),
        { timeout: 5000 }
    );
    await mark("copied");
    await sleep(900);

    // move off the toast and onto the prompt, so the last frames show what was copied
    await hand.moveTo(820, 300);
    await sleep(2200);

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    for (const name of FILES) {
        if (!copied.includes(name)) throw new Error(`The copied prompt doesn't contain ${name}`);
    }
    if (!copied.includes(QUESTION))
        throw new Error("The copied prompt doesn't contain the question");
}
