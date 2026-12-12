import { create } from "zustand";

/** What the status bar shows about an editor: cursor, language, line endings, indentation. */
export type EditorStatus = {
    line: number;
    column: number;
    language: string;
    eol: "LF" | "CRLF";
    indent: string;
    /** The selected text's size, if any is selected; tokens are null until counted. */
    selection: { lines: number; chars: number; tokens: number | null } | null;
};

/** The prompt's editor and the file editor each report here; null while one isn't showing. */
export type EditorStatusMap = { prompt: EditorStatus | null; file: EditorStatus | null };

type ViewerState = {
    /** File to scroll to inside the combined prompt. */
    activePath: string | null;
    editorStatus: EditorStatusMap;
};

export const useViewerStore = create<ViewerState>(() => ({
    activePath: null,
    editorStatus: { prompt: null, file: null }
}));
