"use client";

import { Download } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { projectRoot } from "@/lib/file-names";
import { buildPatch } from "@/lib/patch";
import { listChanges } from "@/lib/workspace-changes";
import { flushEdits, useEditorStore } from "@/store/editor-store";
import { useRepoStore } from "@/store/repo-store";
import { toast } from "@/store/toast-store";

function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    // revoking synchronously can cancel the download in some browsers
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Every change since the import, as a patch for git apply, and how many files it touches. */
function currentPatch() {
    flushEdits();
    const { files } = useRepoStore.getState();
    const { originals, created, deleted } = useEditorStore.getState();
    const changes = listChanges(files, { originals, created, deleted });
    const root = projectRoot([...files.map((f) => f.path), ...Object.keys(deleted)]);
    return { patch: buildPatch(changes, root), count: changes.length };
}

const filesChanged = (count: number) => `${count} file${count === 1 ? "" : "s"} changed`;

async function downloadZip() {
    flushEdits();
    const { files, repoName } = useRepoStore.getState();
    try {
        // only needed here, so it loads on first use
        const { default: JSZip } = await import("jszip");
        const zip = new JSZip();
        for (const file of files) zip.file(file.path, file.content);
        const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
        download(blob, `${repoName ?? "project"}.zip`);
    } catch {
        toast({ key: "export", tone: "error", title: "Couldn't make the ZIP file" });
    }
}

async function copyPatch() {
    const { patch, count } = currentPatch();
    try {
        await navigator.clipboard.writeText(patch);
        toast({
            key: "export",
            title: `Patch copied · ${filesChanged(count)}`,
            description: "Apply it in the project's folder with git apply."
        });
    } catch {
        toast({
            key: "export",
            tone: "error",
            title: "Couldn't copy the patch",
            description: "Your browser blocked it. Download the patch instead."
        });
    }
}

function downloadPatch() {
    const { patch } = currentPatch();
    const { repoName } = useRepoStore.getState();
    download(new Blob([patch], { type: "text/x-diff" }), `${repoName ?? "project"}.patch`);
}

/** Takes the project, with your changes, out of CodePiler: as a ZIP or as a patch. */
export default function ProjectExportMenu() {
    const hasChanges = useEditorStore(
        (s) =>
            Object.keys(s.originals).length > 0 ||
            s.created.size > 0 ||
            Object.keys(s.deleted).length > 0
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    aria-label="Download the project"
                    title="Download the project with your changes"
                    className="btn btn-ghost btn-icon h-7 w-7"
                >
                    <Download size={14} />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuLabel>Project with your changes</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => void downloadZip()}>
                    Download as ZIP
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>
                    {hasChanges ? "Only your changes" : "No changes to export yet"}
                </DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => void copyPatch()} disabled={!hasChanges}>
                    Copy as a patch
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={downloadPatch} disabled={!hasChanges}>
                    Download as a patch
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
