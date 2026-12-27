import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import Ruby from "@/lib/ruby/Ruby";
import type { GuideBlock, GuideInline } from "@/lib/guide/types";

const IMAGE_MAX_WIDTH_PX = 300;
const IMAGE_SIZES = `(max-width: 640px) calc(100vw - 4rem), ${IMAGE_MAX_WIDTH_PX}px`;

export type GuideImageDimensions = {
  width: number;
  height: number;
};

export function GuideImage({
  src,
  alt,
  width,
  height,
}: { src: string; alt: string } & GuideImageDimensions) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={IMAGE_SIZES}
      className="h-auto w-full max-w-[300px]"
      unoptimized
    />
  );
}

function isInternal(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}

export function renderInline(nodes: GuideInline[]): ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.type) {
      case "text":
        return <Ruby key={index} text={node.text} />;
      case "ruby":
        return (
          <ruby key={index}>
            {node.text}
            <rt aria-hidden="true">{node.reading}</rt>
          </ruby>
        );
      case "strong":
        return <strong key={index}>{renderInline(node.children)}</strong>;
      case "emphasis":
        return <em key={index}>{renderInline(node.children)}</em>;
      case "link":
        return isInternal(node.url) ? (
          <Link key={index} href={node.url} className="link">
            {renderInline(node.children)}
          </Link>
        ) : (
          <a
            key={index}
            href={node.url}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            {renderInline(node.children)}
          </a>
        );
      case "break":
        return <br key={index} />;
      default:
        return null;
    }
  });
}

export function renderBlocks(
  blocks: GuideBlock[],
  dimensions: ReadonlyMap<string, GuideImageDimensions>,
): ReactNode[] {
  return blocks.map((block, index) => {
    switch (block.type) {
      case "paragraph":
        return <p key={index}>{renderInline(block.children)}</p>;
      case "heading":
        if (block.depth !== 3) {
          throw new Error(`節の見出しはカードのタイトルとして描く: ${block.anchor}`);
        }
        return (
          <h3 key={index} id={block.anchor} className="font-semibold">
            {renderInline(block.children)}
          </h3>
        );
      case "list":
        return block.ordered ? (
          <ol key={index} className="list-decimal list-inside space-y-2">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item)}</li>
            ))}
          </ol>
        ) : (
          <ul key={index} className="list-disc list-inside space-y-2">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>{renderInline(item)}</li>
            ))}
          </ul>
        );
      case "image": {
        const measured = dimensions.get(block.url);
        if (measured === undefined) {
          throw new Error(`画像の寸法がない: ${block.url}`);
        }
        return (
          <GuideImage
            key={index}
            src={block.url}
            alt={block.alt}
            width={measured.width}
            height={measured.height}
          />
        );
      }
      case "code":
        return (
          <pre
            key={index}
            className="overflow-x-hidden whitespace-pre-wrap break-words rounded-box bg-base-200 p-4 text-base"
          >
            <code className="whitespace-pre-wrap break-words text-base">
              {block.value}
            </code>
          </pre>
        );
      default:
        return null;
    }
  });
}
