/** Lower-case extension of a file name or path, or "" when it has none. */
export function getExtension(path: string) {
    const name = path.split("/").pop() ?? path;
    return name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
}

/** `path` without the slashes at its end. */
export function trimTrailingSlashes(path: string) {
    // A loop, not /\/+$/: that regex retries from every slash and takes seconds on a long run
    // of them, and paths and links come from the user.
    let end = path.length;
    while (end > 0 && path[end - 1] === "/") end--;
    return path.slice(0, end);
}
