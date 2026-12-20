import { RepoNode } from "@/types/repo";

interface TreeNode {
    id: string;
    name: string;
    path: string;
    type: "file" | "folder";
    children: Record<string, TreeNode>;
}

/** Without a prototype, so a folder named "constructor" isn't taken for one already there. */
const noNodes = (): Record<string, TreeNode> => Object.create(null);

export function buildRepoTree(paths: string[]): RepoNode[] {
    const root = noNodes();

    for (const path of paths) {
        const parts = path.split("/");
        let current = root;

        parts.forEach((part, index) => {
            if (!current[part]) {
                const nodePath = parts.slice(0, index + 1).join("/");

                current[part] = {
                    id: nodePath,
                    name: part,
                    path: nodePath,
                    type: index === parts.length - 1 ? "file" : "folder",
                    children: noNodes()
                };
            }

            current = current[part].children;
        });
    }

    function convert(obj: Record<string, TreeNode>): RepoNode[] {
        return Object.values(obj).map((node) => {
            const children = node.type === "folder" ? convert(node.children) : undefined;

            let filePaths: string[] = [];

            if (node.type === "file") {
                filePaths = [node.path];
            } else if (children) {
                // a loop, not push(...paths): spreading ~100k+ items overflows the call stack
                for (const child of children) {
                    for (const path of child.filePaths) filePaths.push(path);
                }
            }

            return {
                id: node.id,
                name: node.name,
                path: node.path,
                type: node.type,
                children,
                filePaths
            };
        });
    }

    return convert(root);
}
