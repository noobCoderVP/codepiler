/** Lower-case extension of a file name or path, or "" when it has none. */
export function getExtension(path: string) {
    const name = path.split("/").pop() ?? path;
    return name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
}
