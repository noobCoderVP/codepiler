import { countTokens } from "gpt-tokenizer";

// Files are plain text to us, so text such as "<|endoftext|>" is counted as ordinary tokens
// instead of making the tokenizer throw.
const options = { disallowedSpecial: new Set<string>() };

self.onmessage = (event: MessageEvent<{ id: number; texts: string[] }>) => {
    const counts = event.data.texts.map((text) => countTokens(text, options));
    self.postMessage({ id: event.data.id, counts });
};
