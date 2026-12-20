import Link from "next/link";
import type { MDXComponents } from "mdx/types";
import { CircleHelp, FolderOpen } from "lucide-react";

function Examples({ children }: { children: React.ReactNode }) {
    return (
        <section className="!mt-12 scroll-mt-24" id="examples">
            <h2 className="inline-flex items-center gap-2 text-2xl font-semibold text-[var(--text-primary)]">
                <FolderOpen size={20} className="text-[var(--accent)]" />
                Examples
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-2">{children}</div>
        </section>
    );
}

function Example({
    title,
    href,
    linkLabel = "Read the full guide",
    children
}: {
    title: string;
    href?: string;
    linkLabel?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-sm leading-6 [&_p]:mt-2">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
            {children}
            {href && (
                <Link
                    href={href}
                    className="mt-3 inline-block text-sm font-semibold text-[var(--accent)] hover:underline"
                >
                    {linkLabel} →
                </Link>
            )}
        </div>
    );
}

function Faq({ children }: { children: React.ReactNode }) {
    return (
        <section className="!mt-12 scroll-mt-24" id="faq">
            <h2 className="inline-flex items-center gap-2 text-2xl font-semibold text-[var(--text-primary)]">
                <CircleHelp size={20} className="text-[var(--accent)]" />
                FAQ
            </h2>
            <div className="mt-5 space-y-4">{children}</div>
        </section>
    );
}

function FaqItem({ question, children }: { question: string; children: React.ReactNode }) {
    return (
        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-sm leading-6 [&_p]:mt-2">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">{question}</h3>
            {children}
        </div>
    );
}

/** How the elements of a docs page are drawn, and the components its MDX can use. */
export const docsComponents: MDXComponents = {
    h2: (props) => (
        <h2
            className="scroll-mt-24 pt-6 text-2xl font-semibold text-[var(--text-primary)]"
            {...props}
        />
    ),
    h3: (props) => (
        <h3
            className="scroll-mt-24 pt-2 text-lg font-semibold text-[var(--text-primary)]"
            {...props}
        />
    ),
    ul: (props) => (
        <ul className="list-disc space-y-2 pl-6 marker:text-[var(--accent)]" {...props} />
    ),
    ol: (props) => (
        <ol className="list-decimal space-y-2 pl-6 marker:text-[var(--accent)]" {...props} />
    ),
    a: ({ href = "", ...props }) => {
        const className = "font-medium text-[var(--accent)] hover:underline";
        // pages of this site go through the router; other sites open as plain links
        return href.startsWith("/") || href.startsWith("#") ? (
            <Link href={href} className={className} {...props} />
        ) : (
            <a href={href} className={className} {...props} />
        );
    },
    // inline code gets a background; inside a code block it keeps only its language class
    code: ({ className = "", ...props }) => (
        <code
            className={`${className} rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[0.9em] text-[var(--text-primary)] [pre_&]:bg-transparent [pre_&]:p-0 [pre_&]:text-[1em]`}
            {...props}
        />
    ),
    pre: (props) => (
        <pre
            // scrollable, so it takes focus and the keyboard can scroll it
            tabIndex={0}
            className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm leading-6 text-[var(--text-primary)]"
            {...props}
        />
    ),
    // Markdown images carry no size for next/image; screenshots live in public/docs
    img: ({ alt = "", ...props }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            alt={alt}
            className="rounded-2xl border border-[var(--border)]"
            loading="lazy"
            {...props}
        />
    ),
    Examples,
    Example,
    Faq,
    FaqItem
};
