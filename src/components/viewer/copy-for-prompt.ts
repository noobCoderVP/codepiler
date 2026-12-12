import { describeLines } from "@/lib/line-range";
import { countTokensBatch } from "@/lib/token-count";
import { formatTokenCount } from "@/lib/token-utils";
import { buildDocument, LineRange } from "@/lib/viewer-formatters";
import { flushEdits } from "@/store/editor-store";
import { usePromptStore } from "@/store/prompt-store";
import { useRepoStore } from "@/store/repo-store";
import { toast } from "@/store/toast-store";

/**
 * Copies one file, or some of its lines, with its path as a header, laid out exactly as it
 * would be inside the prompt in the current format.
 */
export async function copyForPrompt(path: string, range?: LineRange) {
    flushEdits();
    const file = useRepoStore.getState().files.find((f) => f.path === path);
    if (!file) return;

    const { format } = usePromptStore.getState();
    const text = buildDocument(format, [file], {
        ranges: range ? { [path]: range } : undefined
    }).content;
    const name = path.slice(path.lastIndexOf("/") + 1);
    const what = range ? `${describeLines(range)} of ${name}` : name;

    try {
        await navigator.clipboard.writeText(text);
    } catch {
        toast({ key: "copy-file", tone: "error", title: `Couldn't copy ${what}` });
        return;
    }
    const [tokens] = await countTokensBatch([text]);
    toast({
        key: "copy-file",
        title: `Copied ${what}`,
        description: `≈ ${formatTokenCount(tokens)} tokens, with its path as a header.`
    });
}

export async function copyPath(path: string) {
    try {
        await navigator.clipboard.writeText(path);
        toast({ key: "copy-path", title: "Path copied", description: path });
    } catch {
        toast({ key: "copy-path", tone: "error", title: "Couldn't copy the path" });
    }
}
