import { RepoFile } from "@/types/repo";

// Secret files are skipped by name at import (see pre-filter), but keys are also pasted
// straight into source files. These patterns match well-known key formats only, so
// ordinary code rarely sets them off.
const PATTERNS: { kind: string; pattern: RegExp }[] = [
    { kind: "private key", pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/ },
    { kind: "AWS access key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
    {
        kind: "GitHub token",
        pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/
    },
    { kind: "API key (sk-…)", pattern: /\bsk-(?:[a-z]+-)?[A-Za-z0-9_-]{32,}/ },
    { kind: "Stripe key", pattern: /\b[rs]k_live_[0-9A-Za-z]{20,}\b/ },
    { kind: "Slack token", pattern: /\bxox[abpors]-[0-9A-Za-z-]{10,}\b/ },
    { kind: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ }
];

export type SecretFinding = { path: string; kind: string };

type Scanned = Pick<RepoFile, "path" | "content">;

// A file's content never changes after import, so each file is scanned once, however often
// the selection changes. Weak keys: a new import's files replace the old ones and their entries.
const scanned = new WeakMap<Scanned, string | null>();

function secretKind(file: Scanned) {
    let kind = scanned.get(file);
    if (kind === undefined) {
        kind = PATTERNS.find(({ pattern }) => pattern.test(file.content))?.kind ?? null;
        scanned.set(file, kind);
    }
    return kind;
}

/** Files whose contents look like they hold a credential, with the first kind found in each. */
export function findSecrets(files: Scanned[]): SecretFinding[] {
    const findings: SecretFinding[] = [];

    for (const file of files) {
        const kind = secretKind(file);
        if (kind) findings.push({ path: file.path, kind });
    }

    return findings;
}
