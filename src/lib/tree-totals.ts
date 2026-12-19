import { RepoNode } from "@/types/repo";
import { getExtension } from "./paths";

/** Each file extension with how many files have it: the most used first, then by name. */
export function countFileTypes(files: { path: string }[]): [string, number][] {
    const counts = new Map<string, number>();
    for (const file of files) {
        const ext = getExtension(file.path);
        counts.set(ext, (counts.get(ext) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/**
 * The token total of every folder in `nodes`, over the files below it, by folder path. Worked
 * out in one pass, so the tree doesn't add up each folder's files again for every row.
 */
export function folderTokenTotals(
    nodes: RepoNode[],
    tokenMap: Record<string, number>
): Map<string, number> {
    const totals = new Map<string, number>();
    const sum = (children: RepoNode[]): number => {
        let total = 0;
        for (const node of children) {
            if (node.type === "file") {
                total += tokenMap[node.path] ?? 0;
            } else {
                const folderTotal = sum(node.children ?? []);
                totals.set(node.path, folderTotal);
                total += folderTotal;
            }
        }
        return total;
    };
    sum(nodes);
    return totals;
}
