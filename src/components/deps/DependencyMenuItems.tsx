"use client";

import { ContextMenuItem } from "@/components/ui/context-menu";
import { addToPrompt, FAILED_MESSAGE, useDependencyInfo } from "./dependency-info";

/** A file's right-click items for adding what it imports, or what imports it, to the prompt. */
export default function DependencyMenuItems({ path }: { path: string }) {
    const info = useDependencyInfo(path);

    if (info.state === "scanning") {
        return (
            <ContextMenuItem disabled onSelect={() => {}}>
                Finding imports…
            </ContextMenuItem>
        );
    }
    if (info.state === "failed") {
        return (
            <ContextMenuItem disabled onSelect={() => {}}>
                {FAILED_MESSAGE}
            </ContextMenuItem>
        );
    }

    const { imports, deepImports, usedBy, problem } = info;
    return (
        <>
            {imports === null ? (
                <ContextMenuItem disabled onSelect={() => {}}>
                    {problem?.message}
                </ContextMenuItem>
            ) : (
                <ContextMenuItem
                    disabled={imports.length === 0}
                    onSelect={() => addToPrompt(imports, "Its imports")}
                >
                    {imports.length === 0
                        ? "No imports from this project"
                        : `Add its imports (${imports.length})`}
                </ContextMenuItem>
            )}
            {deepImports.length > (imports?.length ?? 0) && (
                <ContextMenuItem onSelect={() => addToPrompt(deepImports, "Imports 2 levels deep")}>
                    Add imports 2 levels deep ({deepImports.length})
                </ContextMenuItem>
            )}
            <ContextMenuItem
                disabled={usedBy.length === 0}
                onSelect={() => addToPrompt(usedBy, "Files that use it")}
            >
                {usedBy.length === 0
                    ? "No files import it"
                    : `Add files that use it (${usedBy.length})`}
            </ContextMenuItem>
        </>
    );
}
