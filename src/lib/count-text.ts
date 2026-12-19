import { countTokens } from "gpt-tokenizer";

// Files are plain text to us, so text such as "<|endoftext|>" is counted as ordinary tokens
// instead of making the tokenizer throw.
const options = { disallowedSpecial: new Set<string>() };

/** Token count of one text, the way every count in the app and the package is made. */
export function countText(text: string): number {
    return countTokens(text, options);
}
