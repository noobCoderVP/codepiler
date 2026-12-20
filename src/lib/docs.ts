import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { evaluate } from "@mdx-js/mdx";
import type { MDXContent } from "mdx/types";
import * as runtime from "react/jsx-runtime";
import rehypeSlug from "rehype-slug";
import { parse } from "yaml";

/** A page of the documentation, read from content/docs/<slug>.mdx. */
export type Doc = {
    /** The page's path under /docs; empty for /docs itself, which is index.mdx. */
    slug: string;
    /** The file's path from the repository root, for the "Edit on GitHub" link. */
    file: string;
    title: string;
    description: string;
    /** Position in the sidebar, smallest first. */
    order: number;
    /** The page's MDX, without its frontmatter. */
    body: string;
};

export const DOCS_DIR = "content/docs";

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

/**
 * Reads one page from its file name and source. Throws, naming the file, when the frontmatter
 * is missing a title, description or order, so a broken page fails the build instead of
 * rendering empty.
 */
export function parseDoc(fileName: string, source: string): Doc {
    const file = `${DOCS_DIR}/${fileName}`;
    const match = FRONTMATTER.exec(source);
    if (!match) throw new Error(`${file}: missing frontmatter`);

    const data: unknown = parse(match[1]);
    const meta = (data ?? {}) as Record<string, unknown>;
    const { title, description, order } = meta;
    if (typeof title !== "string" || !title) throw new Error(`${file}: missing title`);
    if (typeof description !== "string" || !description) {
        throw new Error(`${file}: missing description`);
    }
    if (typeof order !== "number") throw new Error(`${file}: order must be a number`);

    const name = fileName.replace(/\.mdx$/, "");
    return {
        slug: name === "index" ? "" : name,
        file,
        title,
        description,
        order,
        body: source.slice(match[0].length)
    };
}

/** Every page in the docs folder, in sidebar order. */
export function listDocs(
    // the pages are built ahead of time, so the server bundle needn't carry these files
    dir = path.join(/* turbopackIgnore: true */ process.cwd(), DOCS_DIR)
): Doc[] {
    return readdirSync(dir)
        .filter((name) => name.endsWith(".mdx"))
        .map((name) => parseDoc(name, readFileSync(path.join(dir, name), "utf8")))
        .sort((a, b) => a.order - b.order);
}

/** The page at /docs/<slug>, or /docs for no slug; null when there is none. */
export function getDoc(slug = "", docs = listDocs()): Doc | null {
    return docs.find((doc) => doc.slug === slug) ?? null;
}

/** The page's address. The slug is a file name, so it's encoded before it goes into a link. */
export function docHref(slug: string): string {
    return slug ? `/docs/${encodeURIComponent(slug)}` : "/docs";
}

/** Compiles a page's MDX into a component; headings get ids from their text, for links. */
export async function compileDoc(body: string): Promise<MDXContent> {
    const { default: Content } = await evaluate(body, {
        ...runtime,
        rehypePlugins: [rehypeSlug]
    });
    return Content;
}
