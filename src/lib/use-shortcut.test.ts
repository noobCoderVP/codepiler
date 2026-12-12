import { describe, expect, it } from "vitest";
import { matchesCombo } from "./use-shortcut";

const press = (
    key: string,
    mods: Partial<Record<"ctrl" | "meta" | "shift" | "alt", boolean>> = {}
) => ({
    key,
    ctrlKey: !!mods.ctrl,
    metaKey: !!mods.meta,
    shiftKey: !!mods.shift,
    altKey: !!mods.alt
});

describe("matchesCombo", () => {
    it("treats Ctrl and ⌘ alike for mod", () => {
        expect(matchesCombo(press("Enter", { ctrl: true }), "mod+enter")).toBe(true);
        expect(matchesCombo(press("Enter", { meta: true }), "mod+enter")).toBe(true);
        expect(matchesCombo(press("Enter"), "mod+enter")).toBe(false);
    });

    it("requires exactly the modifiers named", () => {
        expect(matchesCombo(press("C", { ctrl: true, shift: true }), "mod+shift+c")).toBe(true);
        expect(matchesCombo(press("c", { ctrl: true }), "mod+shift+c")).toBe(false);
        expect(matchesCombo(press("b", { ctrl: true, shift: true }), "mod+b")).toBe(false);
        expect(matchesCombo(press("b", { ctrl: true, alt: true }), "mod+b")).toBe(false);
    });

    it("matches Alt+letter by key position, for Option on a Mac", () => {
        expect(matchesCombo({ ...press("∑", { alt: true }), code: "KeyW" }, "alt+w")).toBe(true);
        expect(matchesCombo({ ...press("∑"), code: "KeyW" }, "w")).toBe(false);
        expect(matchesCombo(press("PageDown", { alt: true }), "alt+pagedown")).toBe(true);
    });

    it("matches Alt+digit by key position too", () => {
        expect(matchesCombo({ ...press("¡", { alt: true }), code: "Digit1" }, "alt+1")).toBe(true);
        expect(matchesCombo({ ...press("™", { alt: true }), code: "Digit2" }, "alt+1")).toBe(false);
    });

    it("matches the backslash key", () => {
        expect(matchesCombo(press("\\", { ctrl: true }), "mod+\\")).toBe(true);
    });

    it("ignores Shift for symbol keys", () => {
        expect(matchesCombo(press("?", { shift: true }), "?")).toBe(true);
        expect(matchesCombo(press("/"), "/")).toBe(true);
        expect(matchesCombo(press("/", { ctrl: true }), "/")).toBe(false);
    });
});
