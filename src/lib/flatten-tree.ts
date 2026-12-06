import { RepoNode } from "@/types/repo";

export type TreeRow = { node: RepoNode; depth: number };

/**
 * The rows a tree shows, top to bottom: a folder's children follow it only while it is open.
 * The explorer draws only the rows on screen, so it needs the tree as a flat list.
 */
export function flattenTree(nodes: RepoNode[], isOpen: (folderPath: string) => boolean) {
    const rows: TreeRow[] = [];

    const visit = (list: RepoNode[], depth: number) => {
        for (const node of list) {
            rows.push({ node, depth });
            if (node.type === "folder" && node.children && isOpen(node.path)) {
                visit(node.children, depth + 1);
            }
        }
    };

    visit(nodes, 0);
    return rows;
}

/** Folder paths down to `maxDepth` levels (0 = the top level), for "open what's near the top". */
export function folderPaths(nodes: RepoNode[], maxDepth = Infinity) {
    const paths: string[] = [];

    const visit = (list: RepoNode[], depth: number) => {
        if (depth > maxDepth) return;
        for (const node of list) {
            if (node.type !== "folder") continue;
            paths.push(node.path);
            if (node.children) visit(node.children, depth + 1);
        }
    };

    visit(nodes, 0);
    return paths;
}
