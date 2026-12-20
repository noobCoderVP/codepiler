import type { Metadata } from "next";
import DocsPage from "@/components/docs/DocsPage";
import Breadcrumbs from "@/components/content/Breadcrumbs";
import { compileDoc, getDoc } from "@/lib/docs";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
    title: "Docs: Getting Started",
    description:
        "Learn how to use CodePiler: import a project, pick only the files your question is about, and copy one clean prompt into any AI.",
    path: "/docs"
});

export default async function DocsIndexPage() {
    const doc = getDoc();
    if (!doc) return null;
    const Content = await compileDoc(doc.body);

    return (
        <div className="min-w-0">
            <Breadcrumbs
                items={[
                    { name: "Home", href: "/" },
                    { name: "Docs", href: "/docs" }
                ]}
            />
            <DocsPage doc={doc} Content={Content} />
        </div>
    );
}
