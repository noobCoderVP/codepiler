"use client";

import { Network } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { SUPPORTED_LANGUAGES } from "@/lib/deps/languages";
import { openFile } from "@/store/editor-store";
import { useDepsStore } from "@/store/deps-store";
import { useSelectionStore } from "@/store/selection-store";
import { addToPrompt, FAILED_MESSAGE, useDependencyInfo } from "./dependency-info";

/** Files listed per section; "Add all" still adds every one. */
const SHOWN = 50;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

function Note({ children, tone }: { children: React.ReactNode; tone?: "warning" }) {
    return (
        <p
            className={`max-w-[22rem] px-2 py-1.5 text-[11px] leading-snug ${
                tone === "warning" ? "text-[var(--warning)]" : "text-[var(--text-secondary)]"
            }`}
        >
            {children}
        </p>
    );
}

function FileSection({ title, paths, what }: { title: string; paths: string[]; what: string }) {
    const selected = useSelectionStore((s) => s.selected);
    if (paths.length === 0) return null;
    const missing = paths.filter((p) => !selected.has(p)).length;

    return (
        <>
            <DropdownMenuLabel>
                {title} · {paths.length}
            </DropdownMenuLabel>
            {missing > 0 && (
                <DropdownMenuItem onSelect={() => addToPrompt(paths, what)}>
                    <span className="font-medium text-[var(--accent)]">
                        Add {missing === paths.length ? "all" : `the other ${missing}`} to prompt
                    </span>
                </DropdownMenuItem>
            )}
            {paths.slice(0, SHOWN).map((path) => {
                const slash = path.lastIndexOf("/");
                return (
                    <DropdownMenuItem key={path} onSelect={() => openFile(path)}>
                        <span className="flex min-w-0 items-baseline gap-1.5" title={path}>
                            <span className="shrink-0">{path.slice(slash + 1)}</span>
                            <span className="truncate text-[10px] text-[var(--text-secondary)]">
                                {path.slice(0, slash)}
                            </span>
                            {selected.has(path) && (
                                <span className="ml-auto shrink-0 text-[10px] text-[var(--success)]">
                                    In prompt
                                </span>
                            )}
                        </span>
                    </DropdownMenuItem>
                );
            })}
            {paths.length > SHOWN && <Note>…and {paths.length - SHOWN} more</Note>}
        </>
    );
}

/**
 * The open file's imports and the files using it, in the status bar. Opens a list of both,
 * where a file opens on click and either list can be added to the prompt.
 */
export default function DependencyStatus({ path }: { path: string }) {
    const info = useDependencyInfo(path);
    const configErrors = useDepsStore((s) => s.configErrors);

    if (info.state === "scanning") {
        return <span className="shrink-0 whitespace-nowrap px-2">Finding imports…</span>;
    }
    if (info.state === "failed") {
        return (
            <span
                className="shrink-0 whitespace-nowrap px-2 text-[var(--warning)]"
                title={FAILED_MESSAGE}
            >
                Imports unavailable
            </span>
        );
    }

    const { imports, usedBy, outside, problem } = info;
    const unreadable = problem !== null && !problem.unsupported;
    // a file whose language isn't read, and that nothing imports, has nothing to show
    if (problem?.unsupported && usedBy.length === 0) return null;

    const label = [
        imports !== null
            ? plural(imports.length, "import")
            : unreadable
              ? "Imports unreadable"
              : null,
        `used by ${usedBy.length}`
    ]
        .filter(Boolean)
        .join(" · ");

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                title="Files this file imports and files that import it"
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded px-2 transition hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
            >
                <Network size={11} />
                {label}
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                {problem && (
                    <Note tone={unreadable ? "warning" : undefined}>
                        {problem.message}
                        {problem.unsupported && ` Imports are read in ${SUPPORTED_LANGUAGES}.`}
                    </Note>
                )}
                {imports?.length === 0 && (
                    <Note>This file imports no other file of the project.</Note>
                )}
                <FileSection title="Imports" paths={imports ?? []} what="Its imports" />
                {imports && imports.length > 0 && usedBy.length > 0 && <DropdownMenuSeparator />}
                <FileSection title="Used by" paths={usedBy} what="Files that use it" />
                {usedBy.length === 0 && <Note>No file of the project imports this one.</Note>}
                {outside.length > 0 && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>
                            Not in this project · {outside.length}
                        </DropdownMenuLabel>
                        <Note>
                            {outside.slice(0, SHOWN).join(", ")}
                            {outside.length > SHOWN && ` …and ${outside.length - SHOWN} more`}
                        </Note>
                    </>
                )}
                {configErrors.length > 0 && (
                    <Note tone="warning">
                        Couldn&apos;t read {configErrors.join(", ")}, so some imports may be
                        missing.
                    </Note>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
