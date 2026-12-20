// Finds things in the app the way a user would: by their text, title or role, never by CSS
// class, so restyling the app doesn't break the clips.

import { sleep } from "./cursor.mjs";

/** The first visible button whose text is exactly `text`. */
export function buttonByText(page, text) {
    return page.evaluateHandle(
        (wanted) =>
            [...document.querySelectorAll("button")].find(
                (b) => b.textContent.trim() === wanted && b.offsetParent !== null
            ) ?? null,
        text
    );
}

/** The first open menu's item whose text starts with `text`, scrolled into view. */
export function menuItem(page, text) {
    return page.evaluateHandle((wanted) => {
        const item = [...document.querySelectorAll('[role^="menuitem"]')].find((i) =>
            i.textContent.trim().startsWith(wanted)
        );
        item?.scrollIntoView({ block: "nearest" });
        return item ?? null;
    }, text);
}

/** The button that opens a file. `name` is as the row shows it: a name, or a path in By size. */
export function fileButton(page, name) {
    return page.$(`button[title^="Open ${name} ("]`);
}

/** The "Include in prompt" checkbox on the row of the file called `name`. */
export function checkboxFor(page, name) {
    return page.evaluateHandle(
        (wanted) =>
            document
                .querySelector(`button[title^="Open ${wanted} ("]`)
                ?.parentElement?.querySelector('[role="checkbox"]') ?? null,
        name
    );
}

/** The "N selected · T tokens" bar under the tree. */
export function selectedBar(page) {
    return page.evaluateHandle(
        () =>
            [...document.querySelectorAll("button")].find((b) =>
                /^\d+ selected/.test(b.textContent.trim())
            ) ?? null
    );
}

export function selectedCount(page) {
    return page.evaluate(() => {
        const bar = [...document.querySelectorAll("button")].find((b) =>
            /^\d+ selected/.test(b.textContent.trim())
        );
        return bar ? parseInt(bar.textContent, 10) : 0;
    });
}

/** Fails the run when the app doesn't reach the state the clip is about to show. */
export async function expectSelected(page, count) {
    const found = await selectedCount(page);
    if (found !== count) throw new Error(`Expected ${count} files selected, found ${found}`);
}

/** The whole prompt's token count, from the "≈ N tokens" pill, once it stops changing. */
export async function promptTokens(page) {
    const read = () =>
        page.evaluate(() => {
            const pill = [...document.querySelectorAll("div")].find((d) =>
                /^≈ [\d,]+ tokens$/.test(d.textContent.trim())
            );
            return pill ? Number(pill.textContent.replace(/\D/g, "")) : null;
        });
    let last = null;
    for (let i = 0; i < 50; i++) {
        const now = await read();
        if (now !== null && now === last) return now;
        last = now;
        await sleep(150);
    }
    throw new Error("The prompt's token count never settled");
}

/** The smallest box, in page pixels, around all the given elements. */
export async function boxAround(...handles) {
    const boxes = [];
    for (const handle of handles) {
        const box = await handle?.boundingBox?.();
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

export async function waitForText(page, pattern, timeout = 30000) {
    await page.waitForFunction(
        (source) => new RegExp(source).test(document.body.innerText),
        { timeout },
        pattern
    );
}

async function waitUntilReady(page) {
    await waitForText(page, "Try a sample project");
    await sleep(500);
}

/** Opens the built-in sample project and waits for its token counts. */
export async function openSample(page, hand) {
    await waitUntilReady(page);
    await hand.click(await buttonByText(page, "Try a sample project"), "Try a sample project");
    await waitForText(page, "\\d+ selected");
}

/** Opens a ZIP through the real button, answering Chrome's file dialog for the user. */
export async function openZip(page, hand, path) {
    await waitUntilReady(page);
    const [chooser] = await Promise.all([
        page.waitForFileChooser(),
        hand.click(await buttonByText(page, "Choose .zip"), "Choose .zip")
    ]);
    await chooser.accept([path]);
    await waitForText(page, "\\d+ selected");
}
