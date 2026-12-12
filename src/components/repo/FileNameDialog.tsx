"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { checkNewPath, projectRoot } from "@/lib/file-names";
import { addFiles, renameFile } from "@/store/file-actions";
import { useRepoStore } from "@/store/repo-store";

/** A new file, in a folder (the project's own when null), or a new name for a file. */
type Request = { mode: "new"; folder: string | null } | { mode: "rename"; path: string };

const FILE_NAME_EVENT = "codepiler:file-name";

const ask = (request: Request) =>
    window.dispatchEvent(new CustomEvent<Request>(FILE_NAME_EVENT, { detail: request }));

/** Asks for a new file's name, then adds the file, empty, to the project and the prompt. */
export const askNewFile = (folder: string | null = null) => ask({ mode: "new", folder });
/** Asks for a file's new name or folder, then renames it. */
export const askRename = (path: string) => ask({ mode: "rename", path });

/** The dialog behind askNewFile and askRename. */
export default function FileNameDialog() {
    const [request, setRequest] = useState<Request | null>(null);
    // a new form for each request, so it starts from that request's name
    const [key, setKey] = useState(0);

    useEffect(() => {
        const onAsk = (event: Event) => {
            setRequest((event as CustomEvent<Request>).detail);
            setKey((n) => n + 1);
        };
        window.addEventListener(FILE_NAME_EVENT, onAsk);
        return () => window.removeEventListener(FILE_NAME_EVENT, onAsk);
    }, []);

    return (
        <Dialog open={request !== null} onOpenChange={(open) => !open && setRequest(null)}>
            {request && (
                <DialogContent
                    onClose={() => setRequest(null)}
                    className="w-[calc(100%-2rem)] max-w-md"
                >
                    <NameForm key={key} request={request} onDone={() => setRequest(null)} />
                </DialogContent>
            )}
        </Dialog>
    );
}

function NameForm({ request, onDone }: { request: Request; onDone: () => void }) {
    const files = useRepoStore((s) => s.files);
    const paths = useMemo(() => files.map((file) => file.path), [files]);
    const root = projectRoot(paths);
    const relative = (path: string) => (root ? path.slice(root.length + 1) : path);

    const renaming = request.mode === "rename";
    const [value, setValue] = useState(() => {
        if (request.mode === "rename") return relative(request.path);
        return request.folder && request.folder !== root ? `${relative(request.folder)}/` : "";
    });
    const [submitted, setSubmitted] = useState(false);

    const others = renaming ? paths.filter((path) => path !== request.path) : paths;
    const result = checkNewPath(value, root, others);
    const unchanged = renaming && "path" in result && result.path === request.path;
    // an error shows once there is something to judge: a submit, or a name typed
    const error = "error" in result && (submitted || value.trim() !== "") ? result.error : null;

    const submit = (event: FormEvent) => {
        event.preventDefault();
        setSubmitted(true);
        if ("error" in result) return;
        if (request.mode === "rename") {
            if (!unchanged) renameFile(request.path, result.path);
        } else {
            addFiles([{ path: result.path, content: "" }]);
        }
        onDone();
    };

    return (
        <form onSubmit={submit}>
            <DialogHeader>
                <DialogTitle>{renaming ? "Rename file" : "New file"}</DialogTitle>
                <DialogDescription>
                    {renaming
                        ? "Type a new name. Put folders in front of it, like docs/notes.md, to move the file."
                        : "It goes into the prompt, so you can add notes or instructions as a file. Put folders in front of the name, like docs/notes.md, to make them."}
                </DialogDescription>
            </DialogHeader>

            <div className="px-6 py-4">
                <label className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm focus-within:border-[var(--accent)]">
                    {root && (
                        <span className="shrink-0 pl-3 text-[var(--text-secondary)]">{root}/</span>
                    )}
                    <input
                        autoFocus
                        aria-label="File name"
                        aria-invalid={error !== null}
                        aria-describedby="file-name-error"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        // renaming starts with the name selected, without its folder and extension
                        onFocus={(event) => {
                            if (!renaming) return;
                            const input = event.currentTarget;
                            const start = input.value.lastIndexOf("/") + 1;
                            const dot = input.value.lastIndexOf(".");
                            input.setSelectionRange(start, dot > start ? dot : input.value.length);
                        }}
                        spellCheck={false}
                        autoComplete="off"
                        className="min-w-0 flex-1 bg-transparent py-2 pl-0.5 pr-3 outline-none"
                    />
                </label>
                <p
                    id="file-name-error"
                    role={error ? "alert" : undefined}
                    className="mt-1.5 min-h-4 text-xs text-[var(--danger)]"
                >
                    {error}
                </p>
            </div>

            <DialogFooter>
                <span />
                <span className="flex gap-2">
                    <button type="button" onClick={onDone} className="btn btn-secondary btn-sm">
                        Cancel
                    </button>
                    <button type="submit" className="btn btn-primary btn-sm">
                        {renaming ? "Rename" : "Create"}
                    </button>
                </span>
            </DialogFooter>
        </form>
    );
}
