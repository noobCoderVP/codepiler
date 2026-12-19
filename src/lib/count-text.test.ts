import { countTokens } from "gpt-tokenizer";
import { describe, expect, it } from "vitest";
import { countText } from "./count-text";

describe("countText", () => {
    it.each(["", "hello world", "export const a = 1;\n", "naïve café 日本語"])(
        "counts %j like the tokenizer",
        (text) => {
            expect(countText(text)).toBe(countTokens(text));
        }
    );

    it("counts special tokens as ordinary text instead of throwing", () => {
        expect(() => countTokens("a <|endoftext|> b")).toThrow();
        expect(countText("a <|endoftext|> b")).toBeGreaterThan(3);
    });
});
