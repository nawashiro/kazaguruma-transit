import PageHeader from "@/components/layouts/PageHeader";
import GuideArticle from "@/components/guide/GuideArticle";
import { renderInline } from "@/components/guide/GuideRender";
import { readGuide } from "@/lib/guide/read-guide";
import RubyText from "@/lib/ruby/RubyText";

export default async function BeginnersGuidePage() {
  const { document, images } = await readGuide({ name: "beginners-guide.md" });

  return (
    <div>
      <RubyText><PageHeader
        title={renderInline(document.title)}
        description={renderInline(document.description)}
      />
      <GuideArticle document={document} images={images} />
    </RubyText></div>
  );
}
