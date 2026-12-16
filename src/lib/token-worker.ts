import { countText } from "./count-text";

self.onmessage = (event: MessageEvent<{ id: number; texts: string[] }>) => {
    const counts = event.data.texts.map(countText);
    self.postMessage({ id: event.data.id, counts });
};
