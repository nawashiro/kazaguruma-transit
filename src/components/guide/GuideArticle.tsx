import Card from "@/components/ui/Card";

import { renderBlocks, renderInline } from "./GuideRender";
import type { GuideImageDimensions } from "./GuideRender";
import type { GuideDocument } from "@/lib/guide/types";

export type GuideArticleProps = {
  document: GuideDocument;
  images: ReadonlyMap<string, GuideImageDimensions>;
};

export default function GuideArticle({ document, images }: GuideArticleProps) {
  return (
    <div className="space-y-4">
      <Card title="目次">
        <ul className="list">
          {document.toc.map((entry) => {
            const section = document.sections.find(
              (candidate) => candidate.anchor === entry.anchor,
            );
            return (
              <li key={entry.anchor} className="list-row">
                <a href={`#${entry.anchor}`} aria-label={entry.label}>
                  {section ? renderInline(section.title) : entry.label}
                </a>
              </li>
            );
          })}
        </ul>
      </Card>

      {document.sections.map((section) => (
        <Card
          key={section.anchor}
          id={section.anchor}
          className="shadow-md"
          title={renderInline(section.title)}
        >
          <div className="space-y-4">
            {renderBlocks(section.children, images)}
          </div>
        </Card>
      ))}
    </div>
  );
}
