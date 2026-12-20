import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocsPage from "@/components/docs/DocsPage";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import { compileDoc, docHref, getDoc, listDocs } from "@/lib/docs";
import { pageMetadata } from "@/lib/seo";

type Props = {
    params: Promise<{ slug: string }>;
};

// every page is built ahead of time from content/docs, so the files aren't needed at runtime
export const dynamicParams = false;

export function generateStaticParams() {
    return listDocs()
        .filter((doc) => doc.slug)
        .map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const doc = getDoc(slug);

    if (!doc) {
        return {};
    }

    return pageMetadata({
        title: doc.title,
        description: doc.description,
        path: docHref(doc.slug),
        type: "article"
    });
}

export default async function DocSlugPage({ params }: Props) {
    const { slug } = await params;
    const doc = getDoc(slug);

    if (!doc) {
        notFound();
    }

    const Content = await compileDoc(doc.body);

    return (
        <div className="min-w-0">
            <Breadcrumbs
                items={[
                    { name: "Home", href: "/" },
                    { name: "Docs", href: "/docs" },
                    { name: doc.title, href: docHref(doc.slug) }
                ]}
            />
            <DocsPage doc={doc} Content={Content} />
        </div>
    );
}
