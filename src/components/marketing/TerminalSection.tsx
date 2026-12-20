import Link from "next/link";
import CopyPromptButton from "@/components/content/CopyPromptButton";

const COMMAND = "npx codepiler . --copy";

const examples = [
    {
        label: "See what each file costs, and whether it fits",
        command: "npx codepiler ls src --model opus"
    },
    {
        label: "Ask about a file and the files it imports",
        command: 'npx codepiler src/api.ts --deps -t "Why does this fail?"'
    },
    {
        label: "Review only the files you changed",
        command: "git diff --name-only | npx codepiler --stdin -t code-review"
    }
];

export default function TerminalSection() {
    return (
        <section id="terminal" className="scroll-mt-20 px-6 py-16">
            <div className="mx-auto max-w-6xl">
                <div className="max-w-3xl">
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                        In the terminal
                    </p>
                    <h2 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--text-primary)] md:text-4xl">
                        The same prompts, without leaving your terminal.
                    </h2>
                    <p className="mt-4 text-base leading-7 text-[var(--text-secondary)]">
                        Run one command in your project and paste the result into any AI chat. It
                        needs Node 22 or later and no install, and your code stays on your machine.
                    </p>
                </div>

                <div className="mt-10 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
                            <code className="text-sm font-semibold text-[var(--text-primary)]">
                                {COMMAND}
                            </code>
                            <CopyPromptButton text={COMMAND} label="Copy command" />
                        </div>

                        <ul className="mt-6 space-y-4">
                            {examples.map((example) => (
                                <li key={example.command}>
                                    <p className="text-sm text-[var(--text-secondary)]">
                                        {example.label}
                                    </p>
                                    <pre
                                        // scrollable, so it takes focus and the keyboard can scroll it
                                        tabIndex={0}
                                        className="mt-1.5 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs leading-5 text-[var(--text-primary)]"
                                    >
                                        <code>{example.command}</code>
                                    </pre>
                                </li>
                            ))}
                        </ul>

                        <Link
                            href="/docs/cli"
                            className="mt-6 inline-block text-sm font-semibold text-[var(--accent)] hover:underline"
                        >
                            Read the terminal docs →
                        </Link>
                    </div>

                    <video
                        controls
                        muted
                        playsInline
                        preload="none"
                        poster="/clips/terminal.jpg"
                        width={1920}
                        height={1320}
                        aria-label="Silent clip: listing a project's files with their tokens in a terminal, then writing a prompt to a file with one command"
                        className="h-auto w-full rounded-3xl border border-[var(--border)] shadow-[var(--shadow-md)]"
                    >
                        <source src="/clips/terminal.mp4" type="video/mp4" />
                    </video>
                </div>
            </div>
        </section>
    );
}
