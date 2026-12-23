// What the film quotes from the comparison runs. See "What was measured" in
// plans/7-youtube.md for how they were done.

export const QUESTION =
    "Importing a project from a GitHub link fails. What can make it fail, and what does the user see in each case?";

/** The middle one of three agent runs: the tokens read at each step, and the tools it then used. */
export const STEPS = [
    { tokens: 6136, calls: [{ does: "Search", what: "github" }] },
    {
        tokens: 6560,
        calls: [
            { does: "Open", what: "read-github.ts" },
            { does: "Open", what: "GitHubImport.tsx" },
            { does: "Open", what: "useRepoImport.tsx" }
        ]
    },
    { tokens: 13052, calls: [{ does: "Open", what: "repo-loader.ts" }] },
    { tokens: 16742, calls: [{ does: "Search", what: ".error|warning" }] },
    {
        tokens: 17927,
        calls: [
            { does: "Open", what: "RepoUpload.tsx" },
            { does: "Search", what: "error" }
        ]
    },
    { tokens: 21170, calls: [] }
];

/** One CodePiler prompt with five files; the same in all three runs. */
export const PILE_TOKENS = 13063;

/** The architecture page made both ways, one run each. */
export const MAP = {
    agent: { files: 112, calls: 116, tokens: 3520113 },
    pile: { tokens: 322357 }
};
