"use client";

import { useEffect, useRef, useState } from "react";
import {
    loadDirectoryHandle,
    loadDropped,
    loadEntries,
    loadGitHub,
    loadZip
} from "@/lib/repo-loader";
import { pickDirectory, supportsDirectoryPicker } from "@/lib/read-directory-handle";
import { isGitHubLink } from "@/lib/read-github";
import { isTypingTarget } from "@/lib/use-shortcut";
import { entriesFromFileList } from "@/lib/read-files";
import { getDroppedEntries } from "@/lib/read-drop";
import { useRepoStore } from "@/store/repo-store";

/** Pasting a github.com link anywhere outside a text field imports that repository. */
export function usePasteGitHubLink() {
    useEffect(() => {
        const onPaste = (event: ClipboardEvent) => {
            if (isTypingTarget(event.target) || useRepoStore.getState().loading) return;

            const text = event.clipboardData?.getData("text").trim() ?? "";
            if (!isGitHubLink(text)) return;

            event.preventDefault();
            void loadGitHub(text);
        };

        window.addEventListener("paste", onPaste);
        return () => window.removeEventListener("paste", onPaste);
    }, []);
}

/** Folder / ZIP pickers and drag-and-drop handlers shared by every import surface. */
export function useRepoImport() {
    const folderInputRef = useRef<HTMLInputElement | null>(null);
    const zipInputRef = useRef<HTMLInputElement | null>(null);
    const loading = useRepoStore((s) => s.loading);
    const [dragActive, setDragActive] = useState(false);

    const handleDrop = (event: React.DragEvent<HTMLElement>) => {
        event.preventDefault();
        setDragActive(false);
        if (loading) return;

        // a link dragged from the address bar or another page carries no files
        if (event.dataTransfer.files.length === 0) {
            const link =
                event.dataTransfer.getData("text/uri-list") ||
                event.dataTransfer.getData("text/plain");
            if (isGitHubLink(link.trim())) void loadGitHub(link.trim());
            return;
        }

        const dropped = Array.from(event.dataTransfer.files);
        const zipFile = dropped.length === 1 && dropped[0].name.toLowerCase().endsWith(".zip");

        if (zipFile) {
            void loadZip(dropped[0]);
            return;
        }

        // read the entries synchronously: DataTransfer is emptied once this handler returns
        void loadDropped(getDroppedEntries(event.dataTransfer));
    };

    const dropHandlers = {
        onDragOver: (event: React.DragEvent<HTMLElement>) => {
            event.preventDefault();
            if (!loading) setDragActive(true);
        },
        onDragLeave: (event: React.DragEvent<HTMLElement>) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragActive(false);
            }
        },
        onDrop: handleDrop
    };

    const inputs = (
        <>
            <input
                ref={folderInputRef}
                type="file"
                multiple
                {...{ webkitdirectory: "true" }}
                className="hidden"
                onChange={(event) => {
                    const files = event.currentTarget.files;
                    if (files?.length) void loadEntries(entriesFromFileList(files));
                    event.currentTarget.value = "";
                }}
            />
            <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void loadZip(file);
                    event.currentTarget.value = "";
                }}
            />
        </>
    );

    return {
        loading,
        dragActive,
        dropHandlers,
        inputs,
        openFolder: async () => {
            // Chromium: a picker that lets us skip node_modules & co. without listing them
            if (!supportsDirectoryPicker()) return folderInputRef.current?.click();
            try {
                const handle = await pickDirectory();
                if (handle) void loadDirectoryHandle(handle);
            } catch {
                // the picker is blocked here (e.g. by a policy): use the plain folder input
                folderInputRef.current?.click();
            }
        },
        openZip: () => zipInputRef.current?.click()
    };
}
