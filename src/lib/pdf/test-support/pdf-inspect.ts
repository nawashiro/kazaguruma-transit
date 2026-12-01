/**
 * 生成したPDFから文字を取り出す。PDFの本文はFlate圧縮された内容ストリームに
 * 入っており、pdfkitが置く`Tm`と`Tf`から位置と大きさが分かる。文字コードは
 * ページごとの資源にある書体から`ToUnicode`をたどって戻す。書体が違えば同じ
 * 番号でも別の字になるため、資源の対応をたどらずに戻すと文字が化ける。
 *
 * 紙面の契約を検査するために使う。外部のPDF解析の依存を足さない。
 */

import zlib from "node:zlib";

export interface ExtractedText {
  /** 表示する文字。ToUnicodeで戻した値。 */
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly fontSize: number;
  readonly fontName: string;
}

function inflateText(stream: string): string {
  try {
    return zlib.inflateSync(Buffer.from(stream, "latin1")).toString("latin1");
  } catch {
    return stream;
  }
}

interface PdfObjects {
  readonly bodies: Map<number, string>;
  readonly streams: Map<number, string>;
}

function parseObjects(raw: string): PdfObjects {
  const bodies = new Map<number, string>();
  const streams = new Map<number, string>();
  for (const match of raw.matchAll(/(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g)) {
    const id = Number(match[1]);
    const body = match[2];
    bodies.set(id, body);
    const streamMatch = /stream\r?\n([\s\S]*?)endstream/.exec(body);
    if (streamMatch !== null) {
      streams.set(id, inflateText(streamMatch[1]));
    }
  }
  return { bodies, streams };
}

function parseCMap(text: string): Map<number, string> {
  const map = new Map<number, string>();
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const entry of block[1].matchAll(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g,
    )) {
      map.set(
        Number.parseInt(entry[1], 16),
        String.fromCodePoint(Number.parseInt(entry[2], 16)),
      );
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    // 配列形式を先に読み、読んだ範囲を空文字にしてから単一の対応を読む。
    // 空文字にしないと、配列の中の3つの値が範囲指定として読まれる。
    const rest = block[1].replace(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([^\]]*)\]/g,
      (_whole, startHex: string, _endHex: string, list: string) => {
        const start = Number.parseInt(startHex, 16);
        const codes = [...list.matchAll(/<([0-9a-fA-F]+)>/g)].map((item) =>
          String.fromCodePoint(Number.parseInt(item[1], 16)),
        );
        codes.forEach((character, index) => map.set(start + index, character));
        return "";
      },
    );
    for (const entry of rest.matchAll(
      /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g,
    )) {
      const start = Number.parseInt(entry[1], 16);
      const end = Number.parseInt(entry[2], 16);
      const base = Number.parseInt(entry[3], 16);
      for (let code = start; code <= end; code += 1) {
        map.set(code, String.fromCodePoint(base + (code - start)));
      }
    }
  }
  return map;
}

/** 書体の資源名から、その書体の文字コード対応表を引く。 */
function cmapsForPage(
  pageBody: string,
  objects: PdfObjects,
): Map<string, Map<number, string>> {
  const result = new Map<string, Map<number, string>>();
  const resources = /\/Resources\s+(\d+)\s+0\s+R/.exec(pageBody);
  const resourceBody =
    resources === null
      ? pageBody
      : (objects.bodies.get(Number(resources[1])) ?? "");
  const fontDictionary = /\/Font\s*<<([\s\S]*?)>>/.exec(resourceBody);
  if (fontDictionary === null) {
    return result;
  }
  for (const entry of fontDictionary[1].matchAll(
    /\/([A-Za-z0-9]+)\s+(\d+)\s+0\s+R/g,
  )) {
    const fontObject = objects.bodies.get(Number(entry[2]));
    if (fontObject === undefined) {
      continue;
    }
    const toUnicode = /\/ToUnicode\s+(\d+)\s+0\s+R/.exec(fontObject);
    if (toUnicode === null) {
      continue;
    }
    const cmap = objects.streams.get(Number(toUnicode[1]));
    if (cmap === undefined) {
      continue;
    }
    result.set(entry[1], parseCMap(cmap));
  }
  return result;
}

/** 文字を置く命令を読み、位置と大きさを返す。 */
export function extractText(pdf: Buffer): ExtractedText[] {
  const objects = parseObjects(pdf.toString("latin1"));
  const results: ExtractedText[] = [];
  for (const [id, body] of objects.bodies) {
    if (!/\/Type\s*\/Page[^s]/.test(body)) {
      continue;
    }
    const contents = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    if (contents === null) {
      continue;
    }
    const content = objects.streams.get(Number(contents[1]));
    if (content === undefined) {
      continue;
    }
    const cmaps = cmapsForPage(body, objects);
    let x = 0;
    let y = 0;
    let fontSize = 0;
    let fontName = "";
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      const matrix = /^1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm$/.exec(trimmed);
      if (matrix !== null) {
        x = Number(matrix[1]);
        y = Number(matrix[2]);
        continue;
      }
      const font = /^\/(\S+) (-?[\d.]+) Tf$/.exec(trimmed);
      if (font !== null) {
        fontName = font[1];
        fontSize = Number(font[2]);
        continue;
      }
      const show = /^\[<([0-9a-fA-F]*)>[^\]]*\] TJ$/.exec(trimmed);
      if (show === null) {
        continue;
      }
      const hex = show[1];
      const codes: number[] = [];
      for (let index = 0; index + 4 <= hex.length; index += 4) {
        codes.push(Number.parseInt(hex.slice(index, index + 4), 16));
      }
      if (codes.length === 0) {
        continue;
      }
      const map = cmaps.get(fontName);
      results.push({
        text:
          map === undefined
            ? ""
            : codes.map((code) => map.get(code) ?? "").join(""),
        x,
        y,
        fontSize,
        fontName,
      });
    }
    void id;
  }
  return results;
}

/** 紙面の文字をまとめて返す。 */
export function sheetText(pdf: Buffer): string {
  return extractText(pdf)
    .map((item) => item.text)
    .join("");
}

/** 使われている書体の名前を返す。 */
export function fontNames(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");
  return [
    ...new Set(
      [...raw.matchAll(/\/BaseFont\s*\/([A-Za-z0-9+\-_]+)/g)].map(
        (match) => match[1],
      ),
    ),
  ];
}

/** 色空間の名前を返す。 */
export function colourSpaces(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");
  return [
    ...new Set(
      [...raw.matchAll(/\/ColorSpace\s*\/([A-Za-z0-9]+)/g)].map(
        (match) => match[1],
      ),
    ),
  ];
}

/** 文書に付いた項目を取り出す。 */
export function catalogEntry(pdf: Buffer, key: string): string | null {
  const raw = pdf.toString("latin1");
  const pattern = new RegExp(
    `/${key}\\s*\\(([^)]*)\\)|/${key}\\s*/([A-Za-z0-9]+)`,
  );
  const match = pattern.exec(raw);
  if (match === null) {
    return null;
  }
  return match[1] ?? match[2] ?? null;
}

/** UTF-16BEの文字列を戻す。pdfkitは先頭に`FEFF`を置く。 */
function decodeUtf16Be(hex: string): string {
  const units: number[] = [];
  for (let index = 0; index + 4 <= hex.length; index += 4) {
    units.push(Number.parseInt(hex.slice(index, index + 4), 16));
  }
  if (units[0] === 0xfeff) {
    units.shift();
  }
  return String.fromCharCode(...units);
}

/** 代替テキストの一覧を返す。 */
export function altTexts(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");
  const found: string[] = [];
  for (const match of raw.matchAll(/\/Alt\s*<([0-9a-fA-F]+)>/g)) {
    found.push(decodeUtf16Be(match[1]));
  }
  for (const match of raw.matchAll(/\/Alt\s*\(((?:\\.|[^)])*)\)/g)) {
    const bytes = [...match[1].replace(/\\([0-7]{1,3})/g, (_w, octal: string) =>
      String.fromCharCode(Number.parseInt(octal, 8)),
    )].map((character) => character.charCodeAt(0) & 0xff);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      const units: number[] = [];
      for (let index = 2; index + 1 < bytes.length; index += 2) {
        units.push((bytes[index] << 8) | bytes[index + 1]);
      }
      found.push(String.fromCharCode(...units));
    } else {
      found.push(match[1]);
    }
  }
  return found;
}

/** ページ数を数える。 */
export function pageCount(pdf: Buffer): number {
  const raw = pdf.toString("latin1");
  return [...raw.matchAll(/\/Type\s*\/Page[^s]/g)].length;
}
