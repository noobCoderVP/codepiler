// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { isTypingTarget } from "./use-shortcut";

const element = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector("[data-target]");
};

describe("isTypingTarget", () => {
    it("treats text fields as typing targets", () => {
        expect(isTypingTarget(element("<input data-target />"))).toBe(true);
        expect(isTypingTarget(element("<textarea data-target></textarea>"))).toBe(true);
    });

    it("treats the code editor's own input element as a typing target", () => {
        expect(
            isTypingTarget(
                element(
                    '<div class="monaco-editor"><div><div data-target class="native-edit-context"></div></div></div>'
                )
            )
        ).toBe(true);
    });

    it("lets keys on other elements through", () => {
        expect(isTypingTarget(element("<button data-target>Copy</button>"))).toBe(false);
        expect(isTypingTarget(null)).toBe(false);
    });
});
