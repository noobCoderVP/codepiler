"use client";

import { useState } from "react";
import { FaGithub } from "react-icons/fa";
import { loadGitHub } from "@/lib/repo-loader";
import { useRepoStore } from "@/store/repo-store";

type Props = {
    size?: "sm" | "lg";
    autoFocus?: boolean;
};

/** Imports a public repository straight from GitHub into the browser. */
export default function GitHubImport({ size = "sm", autoFocus }: Props) {
    const loading = useRepoStore((s) => s.loading);
    const [url, setUrl] = useState("");

    return (
        <form
            className="flex w-full gap-1.5"
            onSubmit={(event) => {
                event.preventDefault();
                if (url.trim() && !loading) void loadGitHub(url);
            }}
        >
            <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="github.com/owner/repo"
                aria-label="Public GitHub repository link"
                autoFocus={autoFocus}
                spellCheck={false}
                className={`input min-w-0 flex-1 ${size === "lg" ? "px-3 py-2 text-sm" : "px-2.5 py-1 text-xs"}`}
            />
            <button
                type="submit"
                disabled={loading || !url.trim()}
                className={`btn btn-secondary ${size === "lg" ? "btn-lg" : "btn-sm"}`}
            >
                <FaGithub size={size === "lg" ? 16 : 13} />
                Import
            </button>
        </form>
    );
}
