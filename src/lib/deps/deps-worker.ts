import { answer, createDepsIndex, DepsRequest } from "./deps-index";

// Reads the project's imports off the page's thread: see answer() for what it sends back.

const index = createDepsIndex();

self.onmessage = (event: MessageEvent<DepsRequest>) => self.postMessage(answer(index, event.data));
