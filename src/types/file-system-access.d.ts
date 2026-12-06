// showDirectoryPicker isn't in TypeScript's DOM types yet (Chromium only). Optional, so
// callers have to check that it exists.
interface Window {
    showDirectoryPicker?: (options?: {
        id?: string;
        mode?: "read" | "readwrite";
    }) => Promise<FileSystemDirectoryHandle>;
}
