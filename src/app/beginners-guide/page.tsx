import PageHeader from "@/components/layouts/PageHeader";
import GuideArticle from "@/components/guide/GuideArticle";
import { renderInline } from "@/components/guide/GuideRender";
import { readGuide } from "@/lib/guide/read-guide";

export default async function BeginnersGuidePage() {
  const { document, images } = await readGuide({ name: "beginners-guide.md" });

  return (
    <div className="ruby-text">
      <PageHeader
        title={renderInline(document.title)}
        description={renderInline(document.description)}
      />
      <GuideArticle document={document} images={images} />
    </div>
  );
}
