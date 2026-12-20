// Clip 3: right-click a file to add what it imports. See plans/3-imports.md.

import {
    boxAround,
    buttonByText,
    checkboxFor,
    expectSelected,
    fileButton,
    menuItem,
    openSample
} from "./lib/app.mjs";
import { sleep } from "./lib/cursor.mjs";

export default async function imports(page, hand, mark) {
    await mark("open");
    await openSample(page, hand);
    await sleep(500);

    await mark("clear");
    await hand.click(await buttonByText(page, "Clear"), "Clear");
    await sleep(300);

    await mark("pick");
    await hand.click(await checkboxFor(page, "index.ts"), "the checkbox for index.ts");
    await expectSelected(page, 1);
    await sleep(700);

    await mark("menu");
    await hand.click(await fileButton(page, "index.ts"), "index.ts", { button: "right" });
    await page.waitForSelector('[role="menu"]');
    await sleep(500);
    await mark("menuOpen", await boxAround(await page.$('[role="menu"]')));
    await sleep(500);

    await mark("add");
    await hand.click(
        await menuItem(page, "Add imports 2 levels deep"),
        "Add imports 2 levels deep"
    );
    await sleep(400);
    await expectSelected(page, 3);
    await mark("added");
    await hand.moveTo(330, 560);
    await sleep(2600);
}
