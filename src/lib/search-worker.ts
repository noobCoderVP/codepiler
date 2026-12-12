import { buildMatcher, createSearch, SearchOptions } from "./search-core";

// Searches run here, off the page's thread, so typing a query never stutters. The worker keeps
// its own copy of the files, sent once per project and then file by file as they are edited.

export type SearchRequest =
    | { type: "files"; files: { path: string; content: string }[] }
    | { type: "update"; path: string; content: string }
    | { type: "remove"; path: string }
    | { type: "search"; id: number; options: SearchOptions };

/** Files searched between checks for a newer search. */
const STEP_FILES = 200;

const files = new Map<string, string>();
let latest = 0;

self.onmessage = (event: MessageEvent<SearchRequest>) => {
    const message = event.data;
    if (message.type === "files") {
        files.clear();
        for (const file of message.files) files.set(file.path, file.content);
    } else if (message.type === "update") {
        files.set(message.path, message.content);
    } else if (message.type === "remove") {
        files.delete(message.path);
    } else {
        latest = message.id;
        void run(message.id, message.options);
    }
};

async function run(id: number, options: SearchOptions) {
    const matcher = buildMatcher(options);
    if (!(matcher instanceof RegExp)) {
        self.postMessage({ type: "error", id, error: matcher.error });
        return;
    }

    const list = [...files].map(([path, content]) => ({ path, content }));
    const search = createSearch(list, matcher);
    while (!search.step(STEP_FILES)) {
        self.postMessage({ type: "progress", id, searched: search.searched(), total: list.length });
        // let a newer search arrive; if one has, this one stops
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (id !== latest) return;
    }
    if (id === latest) self.postMessage({ type: "results", id, result: search.result });
}
