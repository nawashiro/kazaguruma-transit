import { unified } from "unified";
import remarkParse from "remark-parse";

import { GuideContentError } from "./errors";
import { expandRuby } from "./ruby";
import { Slugger, slugify } from "./slug";
import type {
  GuideBlock,
  GuideDocument,
  GuideInline,
  GuideSection,
  GuideSegment,
  GuideTocEntry,
} from "./types";

const UNSUPPORTED_NODES = new Set([
  "inlineCode",
  "table",
  "tableRow",
  "tableCell",
  "blockquote",
  "thematicBreak",
  "footnoteDefinition",
  "footnoteReference",
  "definition",
]);

type MdNode = {
  type: string;
  value?: string;
  lang?: string;
  depth?: number;
  ordered?: boolean;
  url?: string;
  alt?: string;
  children?: MdNode[];
  position?: { start?: { line?: number } };
};

type ParseOptions = {
  source: string;
};

function lineOf(node: MdNode): number | null {
  return node.position?.start?.line ?? null;
}

function describeLine(node: MdNode): string {
  const line = lineOf(node);
  return line === null ? "" : ` (${line}行目)`;
}

function inlineSegments(
  value: string,
  source: string,
  node: MdNode,
): GuideSegment[] {
  try {
    return expandRuby(value, source);
  } catch (error) {
    if (error instanceof GuideContentError) {
      throw new GuideContentError(
        source,
        `${error.message.replace(`${source}: `, "")}${describeLine(node)}`,
      );
    }
    throw error;
  }
}

function toInline(nodes: MdNode[], source: string): GuideInline[] {
  const result: GuideInline[] = [];

  for (const node of nodes) {
    switch (node.type) {
      case "text": {
        result.push(...inlineSegments(node.value ?? "", source, node));
        break;
      }
      case "strong": {
        result.push({
          type: "strong",
          children: toInline(node.children ?? [], source),
        });
        break;
      }
      case "emphasis": {
        result.push({
          type: "emphasis",
          children: toInline(node.children ?? [], source),
        });
        break;
      }
      case "link": {
        result.push({
          type: "link",
          url: node.url ?? "",
          children: toInline(node.children ?? [], source),
        });
        break;
      }
      case "break": {
        result.push({ type: "break" });
        break;
      }
      case "image": {
        result.push(...inlineSegments(node.alt ?? "", source, node));
        break;
      }
      case "html": {
        result.push(...inlineSegments(node.value ?? "", source, node));
        break;
      }
      default: {
        throw unsupported(node, source);
      }
    }
  }

  return mergeText(result);
}

/** 同じ種類の文字区間を1つにまとめる。ルビの有無で区切る。 */
function mergeText(nodes: GuideInline[]): GuideInline[] {
  const merged: GuideInline[] = [];
  for (const node of nodes) {
    const last = merged[merged.length - 1];
    if (
      node.type === "text" &&
      last !== undefined &&
      last.type === "text"
    ) {
      merged[merged.length - 1] = {
        type: "text",
        text: last.text + node.text,
      };
      continue;
    }
    merged.push(node);
  }
  return merged;
}

function plainInline(nodes: GuideInline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
        case "ruby":
          return node.text;
        case "strong":
        case "emphasis":
        case "link":
          return plainInline(node.children);
        case "break":
          return " ";
        default:
          return "";
      }
    })
    .join("");
}

function unsupported(node: MdNode, source: string): GuideContentError {
  return new GuideContentError(
    source,
    `扱えない記法: ${node.type}${describeLine(node)}`,
  );
}

function toBlock(node: MdNode, source: string, slugger: Slugger): GuideBlock {
  switch (node.type) {
    case "heading": {
      const depth = node.depth === 3 ? 3 : 2;
      const children = toInline(node.children ?? [], source);
      const base = slugify(plainInline(children));
      if (base.length === 0) {
        throw new GuideContentError(
          source,
          `見出しにアンカーを作れる文字がない${describeLine(node)}`,
        );
      }
      return { type: "heading", depth, anchor: slugger.take(base), children };
    }
    case "paragraph": {
      const children = toInline(node.children ?? [], source);
      const onlyImage =
        children.length === 1 && isImagePlaceholder(node.children ?? []);
      if (onlyImage) {
        const image = (node.children ?? [])[0];
        return {
          type: "image",
          url: image.url ?? "",
          alt: image.alt ?? "",
        };
      }
      return { type: "paragraph", children };
    }
    case "list": {
      const items = (node.children ?? []).map((item) =>
        listItemInline(item, source),
      );
      return { type: "list", ordered: node.ordered === true, items };
    }
    case "image": {
      return { type: "image", url: node.url ?? "", alt: node.alt ?? "" };
    }
    case "code": {
      const lang = typeof node.lang === "string" && node.lang.trim().length > 0
        ? node.lang.trim()
        : undefined;
      return {
        type: "code",
        ...(lang === undefined ? {} : { lang }),
        value: node.value ?? "",
      };
    }
    default: {
      throw unsupported(node, source);
    }
  }
}

function isImagePlaceholder(nodes: MdNode[]): boolean {
  return nodes.length === 1 && nodes[0].type === "image";
}

/** リスト項目の中身を1つの並びにする。段落はその子の並びとみなす。 */
function listItemInline(item: MdNode, source: string): GuideInline[] {
  const children = item.children ?? [];
  const nodes = children.flatMap((child) => {
    if (child.type === "paragraph") return child.children ?? [];
    if (child.type === "heading") {
      throw new GuideContentError(
        source,
        `リスト項目の中の見出しは扱えない${describeLine(child)}`,
      );
    }
    return [child];
  });
  return toInline(nodes, source);
}

/**
 * 本文中の画像を独立したブロックとして扱うため、段落の子に画像がある場合も
 * 画像ブロックとして切り出す。段落の中の画像は本文の流れに置く。
 */
function splitParagraphImages(
  node: MdNode,
  source: string,
  slugger: Slugger,
): GuideBlock[] {
  if (node.type !== "paragraph") {
    return [toBlock(node, source, slugger)];
  }

  const children = node.children ?? [];
  if (!children.some((child) => child.type === "image")) {
    return [toBlock(node, source, slugger)];
  }

  const blocks: GuideBlock[] = [];
  let buffer: MdNode[] = [];

  const flush = (): void => {
    if (buffer.length === 0) return;
    blocks.push({
      type: "paragraph",
      children: toInline(buffer, source),
    });
    buffer = [];
  };

  for (const child of children) {
    if (child.type === "image") {
      flush();
      blocks.push({
        type: "image",
        url: child.url ?? "",
        alt: child.alt ?? "",
      });
      continue;
    }
    buffer.push(child);
  }
  flush();

  return blocks;
}

function readFrontmatter(
  raw: string,
  source: string,
): { meta: { title: string; description: string }; body: string } {
  if (!raw.startsWith("---\n")) {
    throw new GuideContentError(source, "先頭にfrontmatterがない");
  }
  const end = raw.indexOf("\n---\n", 4);
  if (end === -1) {
    throw new GuideContentError(source, "frontmatterの終わりがない");
  }

  const header = raw.slice(4, end);
  const body = raw.slice(end + 5);
  const meta: Record<string, string> = {};

  for (const line of header.split("\n")) {
    if (line.trim().length === 0) continue;
    const separator = line.indexOf(":");
    if (separator === -1) {
      throw new GuideContentError(source, `frontmatterの行が読めない: ${line}`);
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key !== "title" && key !== "description") {
      throw new GuideContentError(source, `frontmatterに未知の項目: ${key}`);
    }
    meta[key] = value;
  }

  if (!meta.title) {
    throw new GuideContentError(source, "frontmatterにtitleがない");
  }
  if (!meta.description) {
    throw new GuideContentError(source, "frontmatterにdescriptionがない");
  }

  return {
    meta: { title: meta.title, description: meta.description },
    body,
  };
}

/**
 * Markdownを案内ページの文書へ変換する。
 *
 * 深度2の見出しが節と目次を作る。深度3は節の中の小見出しになる。最初の深度2
 * 見出しより前の本文は置き場所がないのでエラーにする。
 */
export function parseGuide(raw: string, { source }: ParseOptions): GuideDocument {
  const { meta, body } = readFrontmatter(raw, source);
  const tree = unified().use(remarkParse).parse(body) as unknown as MdNode;
  const slugger = new Slugger();
  const sections: GuideSection[] = [];
  const toc: GuideTocEntry[] = [];
  let current: GuideSection | null = null;

  for (const node of tree.children ?? []) {
    if (UNSUPPORTED_NODES.has(node.type)) {
      throw unsupported(node, source);
    }

    if (node.type === "heading" && node.depth === 2) {
      const children = toInline(node.children ?? [], source);
      const base = slugify(plainInline(children));
      if (base.length === 0) {
        throw new GuideContentError(
          source,
          `見出しにアンカーを作れる文字がない${describeLine(node)}`,
        );
      }
      const anchor = slugger.take(base);
      current = { anchor, title: children, children: [] };
      sections.push(current);
      toc.push({ anchor, label: plainInline(children) });
      continue;
    }

    if (node.type === "heading" && node.depth === 1) {
      throw new GuideContentError(
        source,
        `見出しの深さ1は使わない。titleで指定する${describeLine(node)}`,
      );
    }

    if (current === null) {
      throw new GuideContentError(
        source,
        `最初の見出しより前の本文がある${describeLine(node)}`,
      );
    }

    current.children.push(...splitParagraphImages(node, source, slugger));
  }

  return {
    title: expandRuby(meta.title, source),
    description: expandRuby(meta.description, source),
    toc,
    sections,
  };
}
