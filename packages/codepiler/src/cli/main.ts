import { copyToClipboard } from "./clipboard";
import { run } from "./run";

async function readStdin() {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString("utf8");
}

/** The `codepiler` command: the only place that touches the process. */
export async function main() {
    // exitCode rather than exit(), so a large prompt piped to another program is fully written
    process.exitCode = await run(process.argv.slice(2), {
        stdout: process.stdout,
        stderr: process.stderr,
        readStdin,
        env: process.env,
        cwd: process.cwd(),
        copy: (text) => copyToClipboard(text)
    });
}
