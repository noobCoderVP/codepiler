// Clip 1: import the sample project, pick three files, ask a question, copy the prompt.
// The timings it aims for are in PLAN.md; the marks it writes place the film's zooms and
// captions (films/hero/).

import { sleep } from "./lib/cursor.mjs";

const FILES = ["todo-service.ts", "todos.ts", "types.ts"];
const QUESTION = "Why does toggling a todo that doesn't exist crash the server?";

/** The first button whose visible text is exactly `text`. */
function buttonByText(page, text) {
    return page.evaluateHandle(
        (wanted) =>
            [...document.querySelectorAll("button")].find(
                (b) => b.textContent.trim() === wanted && b.offsetParent !== null
            ) ?? null,
        text
    );
}

/** The "Include in prompt" checkbox on the tree row of the file called `name`. */
function checkboxFor(page, name) {
    return page.evaluateHandle(
        (wanted) =>
            document
                .querySelector(`button[title^="Open ${wanted} ("]`)
                ?.parentElement?.querySelector('[role="checkbox"]') ?? null,
        name
    );
}

/** The "N selected · T tokens" bar under the tree. */
function selectedBar(page) {
    return page.evaluateHandle(
        () =>
            [...document.querySelectorAll("button")].find((b) =>
                /^\d+ selected/.test(b.textContent.trim())
            ) ?? null
    );
}

/** The smallest box, in page pixels, around all the given elements. */
async function boxAround(...handles) {
    const boxes = [];
    for (const handle of handles) {
        const box = await handle.boundingBox();
        if (!box) throw new Error("An element to frame isn't visible");
        boxes.push(box);
    }
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    const right = Math.max(...boxes.map((b) => b.x + b.width));
    const bottom = Math.max(...boxes.map((b) => b.y + b.height));
    return {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(right - x),
        height: Math.round(bottom - y)
    };
}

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
    const summary = await page.evaluate(
        (bar) => bar?.textContent.trim() ?? "none selected",
        await selectedBar(page)
    );
    if (!summary.startsWith(`${FILES.length} selected`)) {
        throw new Error(`Expected ${FILES.length} files selected, the bar says "${summary}"`);
    }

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
