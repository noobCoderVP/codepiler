import { BookOpenText, Pencil } from "lucide-react";
import type { MDXContent } from "mdx/types";
import { docsComponents } from "@/components/docs/mdx-components";
import type { Doc } from "@/lib/docs";
import { GITHUB_URL } from "@/lib/seo";

/** A docs page: its title and description, its compiled MDX, and a link to edit it. */
export default function DocsPage({ doc, Content }: { doc: Doc; Content: MDXContent }) {
    return (
        <article className="rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm md:p-10">
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                <BookOpenText size={15} />
                CodePiler Docs
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                {doc.title}
            </h1>

            <p className="mt-4 max-w-3xl text-base leading-7 text-[var(--text-secondary)]">
                {doc.description}
            </p>

            <div className="mt-6 space-y-4 text-base leading-7 text-[var(--text-secondary)]">
                <Content components={docsComponents} />
            </div>

            <a
                href={`${GITHUB_URL}/edit/master/${encodeURI(doc.file)}`}
                className="mt-12 inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] hover:underline"
            >
                <Pencil size={14} />
                Edit this page on GitHub
            </a>
        </article>
    );
}
