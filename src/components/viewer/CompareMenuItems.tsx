"use client";

import { ContextMenuItem } from "@/components/ui/context-menu";
import { compareWith, openChanges, selectForCompare, useEditorStore } from "@/store/editor-store";
import { toast } from "@/store/toast-store";

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Picks a file to compare, and says how to pick the second one. */
export function pickForCompare(path: string) {
    selectForCompare(path);
    toast({
        key: "compare",
        title: `${fileName(path)} selected for compare`,
        description: `Right-click another file or its tab and choose Compare with ${fileName(path)}.`
    });
}

/** Menu items to see a file's changes, or to compare it with another file. */
export default function CompareMenuItems({ path }: { path: string }) {
    const candidate = useEditorStore((s) => s.compareCandidate);
    const edited = useEditorStore((s) => path in s.originals);

    return (
        <>
            {edited && (
                <ContextMenuItem onSelect={() => openChanges(path)}>Show changes</ContextMenuItem>
            )}
            {candidate && candidate !== path && (
                <ContextMenuItem onSelect={() => compareWith(path)}>
                    Compare with {fileName(candidate)}
                </ContextMenuItem>
            )}
            <ContextMenuItem onSelect={() => pickForCompare(path)}>
                Select for compare
            </ContextMenuItem>
        </>
    );
}
