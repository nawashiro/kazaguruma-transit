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
  /** 1から数えたページ番号。 */
  readonly page: number;
  /** 文字の塗り色。`scn`か`g`で指定された最後の値。 */
  readonly fill: string;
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

/**
 * ページの入れ物が並べた順に、ページの本文を返す。紙面の検査は「何ページ目に
 * 何があるか」を見るため、オブジェクトの番号順ではなく紙面の順に読む。
 */
function pageBodiesInOrder(objects: PdfObjects): string[] {
  const pagesNode = [...objects.bodies.values()].find((body) =>
    /\/Type\s*\/Pages[^a-zA-Z]/.test(body),
  );
  const kids =
    pagesNode === undefined
      ? null
      : /\/Kids\s*\[([^\]]*)\]/.exec(pagesNode);
  if (kids !== null) {
    const ordered = [...kids[1].matchAll(/(\d+)\s+0\s+R/g)]
      .map((entry) => objects.bodies.get(Number(entry[1])))
      .filter((body): body is string => body !== undefined);
    if (ordered.length > 0) {
      return ordered;
    }
  }
  return [...objects.bodies.values()].filter((body) =>
    /\/Type\s*\/Page[^a-zA-Z]/.test(body),
  );
}

/** 文字を置く命令を読み、位置と大きさを返す。 */
export function extractText(pdf: Buffer): ExtractedText[] {
  const objects = parseObjects(pdf.toString("latin1"));
  const results: ExtractedText[] = [];
  const pages = pageBodiesInOrder(objects);
  for (const [index, body] of pages.entries()) {
    const page = index + 1;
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
    let fill = "";
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (/scn$/.test(trimmed) || /^[\d.]+ g$/.test(trimmed)) {
        fill = trimmed;
        continue;
      }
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
      const show = /^\[([\s\S]*?)\] TJ$/.exec(trimmed);
      if (show === null) {
        continue;
      }
      const codes: number[] = [];
      for (const hex of show[1].matchAll(/<([0-9a-fA-F]*)>/g)) {
        for (let index = 0; index + 4 <= hex[1].length; index += 4) {
          codes.push(Number.parseInt(hex[1].slice(index, index + 4), 16));
        }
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
        page,
        fill,
      });
    }
  }
  return results;
}

/**
 * 紙面の本文をまとめて返す。ルビは本文より小さいので、本文の大きさに満たない
 * 文字を落とす。ルビを除くのは、憲章が「ルビを除くユーザー向け文字」を対象に
 * しているため。
 */
export function sheetText(pdf: Buffer, bodySize = 12): string {
  return extractText(pdf)
    .filter((item) => item.fontSize >= bodySize)
    .map((item) => item.text)
    .join("");
}

/** 紙面のルビをまとめて返す。 */
export function rubyText(pdf: Buffer, bodySize = 12): string {
  return extractText(pdf)
    .filter((item) => item.fontSize < bodySize)
    .map((item) => item.text)
    .join("");
}

/** 指定したページの文字をまとめて返す。 */
export function pageText(pdf: Buffer, page: number): string {
  return extractText(pdf)
    .filter((item) => item.page === page)
    .map((item) => item.text)
    .join("");
}

/** 文字の下端。`y`はベースラインなので、下降部の分だけ足す。 */
export function textBottomPt(item: ExtractedText, sheetHeight: number): number {
  return sheetHeight - item.y + item.fontSize * 0.15;
}

/** 文字の上端。`y`はベースラインなので、上昇部の分だけ引く。 */
export function textTopPt(item: ExtractedText, sheetHeight: number): number {
  return sheetHeight - item.y - item.fontSize * 0.88;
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

const LITERAL_ESCAPES: Readonly<Record<string, number>> = {
  n: 0x0a,
  r: 0x0d,
  t: 0x09,
  b: 0x08,
  f: 0x0c,
  "(": 0x28,
  ")": 0x29,
  "\\": 0x5c,
};

/**
 * PDFのリテラル文字列をバイト列に戻す。エスケープを畳まないと、UTF-16BEの
 * 途中に`\)`が現れたときに桁がずれ、以降の文字が読めなくなる。
 */
function decodeLiteralString(raw: string, start: number): { bytes: number[]; end: number } {
  const bytes: number[] = [];
  let index = start;
  while (index < raw.length) {
    const character = raw[index];
    if (character === ")") {
      return { bytes, end: index + 1 };
    }
    if (character !== "\\") {
      bytes.push(character.charCodeAt(0) & 0xff);
      index += 1;
      continue;
    }
    const next = raw[index + 1];
    const octal = /^[0-7]{1,3}/.exec(raw.slice(index + 1, index + 4));
    if (octal !== null) {
      bytes.push(Number.parseInt(octal[0], 8) & 0xff);
      index += 1 + octal[0].length;
      continue;
    }
    if (next === undefined) {
      break;
    }
    bytes.push(LITERAL_ESCAPES[next] ?? (next.charCodeAt(0) & 0xff));
    index += 2;
  }
  return { bytes, end: index };
}

/** 代替テキストの一覧を返す。 */
export function altTexts(pdf: Buffer): string[] {
  const raw = pdf.toString("latin1");
  const found: string[] = [];
  for (const match of raw.matchAll(/\/Alt\s*<([0-9a-fA-F]+)>/g)) {
    found.push(decodeUtf16Be(match[1]));
  }
  let cursor = 0;
  while (cursor < raw.length) {
    const key = raw.indexOf("/Alt", cursor);
    if (key < 0) {
      break;
    }
    let index = key + "/Alt".length;
    while (raw[index] === " ") {
      index += 1;
    }
    if (raw[index] !== "(") {
      cursor = index;
      continue;
    }
    const { bytes, end } = decodeLiteralString(raw, index + 1);
    cursor = end;
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      const units: number[] = [];
      for (let offset = 2; offset + 1 < bytes.length; offset += 2) {
        units.push((bytes[offset] << 8) | bytes[offset + 1]);
      }
      found.push(String.fromCharCode(...units));
    } else {
      found.push(String.fromCharCode(...bytes));
    }
  }
  return found;
}

/** ページ数を数える。 */
export function pageCount(pdf: Buffer): number {
  const raw = pdf.toString("latin1");
  return [...raw.matchAll(/\/Type\s*\/Page[^a-zA-Z]/g)].length;
}

/** 構造要素のうち、指定した名前のものを数える。 */
export function structureCount(pdf: Buffer, type: string): number {
  const raw = pdf.toString("latin1");
  return raw.split(`/S /${type}`).length - 1;
}

/** 埋め込んだ画像の寸法を、埋め込まれた順に返す。 */
export function imageSizes(pdf: Buffer): Array<{ width: number; height: number }> {
  const raw = pdf.toString("latin1");
  const sizes: Array<{ width: number; height: number }> = [];
  for (const match of raw.matchAll(
    /\/Subtype\s*\/Image[\s\S]{0,400}?\/Width\s+(\d+)[\s\S]{0,200}?\/Height\s+(\d+)/g,
  )) {
    sizes.push({ width: Number(match[1]), height: Number(match[2]) });
  }
  return sizes;
}

export interface EmbeddedImage {
  readonly width: number;
  readonly height: number;
  readonly data: Buffer;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  return pb <= pc ? b : c;
}

function unfilterPng(data: Buffer, columns: number, colors: number): Buffer {
  const rowLength = columns * colors;
  if (data.length % (rowLength + 1) !== 0) {
    throw new Error("画像の行長が一致しません");
  }
  const rowCount = data.length / (rowLength + 1);
  const out = Buffer.alloc(rowCount * rowLength);
  for (let row = 0; row < rowCount; row += 1) {
    const filter = data[row * (rowLength + 1)];
    const source = data.subarray(
      row * (rowLength + 1) + 1,
      row * (rowLength + 1) + 1 + rowLength,
    );
    const target = out.subarray(row * rowLength, (row + 1) * rowLength);
    for (let index = 0; index < rowLength; index += 1) {
      const left = index >= colors ? target[index - colors] : 0;
      const up =
        row > 0 ? out[(row - 1) * rowLength + index] : 0;
      const upperLeft =
        row > 0 && index >= colors
          ? out[(row - 1) * rowLength + index - colors]
          : 0;
      let value = source[index];
      switch (filter) {
        case 1:
          value += left;
          break;
        case 2:
          value += up;
          break;
        case 3:
          value += Math.floor((left + up) / 2);
          break;
        case 4:
          value += paeth(left, up, upperLeft);
          break;
        default:
          break;
      }
      target[index] = value & 0xff;
    }
  }
  return out;
}

/** PDFに埋め込んだ画像を、伸張した画素で返す。 */
export function embeddedImages(pdf: Buffer): EmbeddedImage[] {
  const objects = parseObjects(pdf.toString("latin1"));
  const images: EmbeddedImage[] = [];
  for (const [id, body] of objects.bodies) {
    if (
      !/\/Subtype\s*\/Image\b/.test(body) ||
      !/\/Filter\s*\/FlateDecode\b/.test(body)
    ) {
      continue;
    }
    const width = Number(/\/Width\s+(\d+)/.exec(body)?.[1]);
    const height = Number(/\/Height\s+(\d+)/.exec(body)?.[1]);
    const stream = objects.streams.get(id);
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      stream === undefined
    ) {
      continue;
    }
    const reference = /\/DecodeParms\s+(\d+)\s+0\s+R/.exec(body);
    const parameters =
      reference === null
        ? (/\/DecodeParms\s*<<([\s\S]*?)>>/.exec(body)?.[1] ?? "")
        : (objects.bodies.get(Number(reference[1])) ?? "");
    const predictor = Number(
      /\/Predictor\s+(\d+)/.exec(parameters)?.[1] ?? "1",
    );
    const colors = Number(/\/Colors\s+(\d+)/.exec(parameters)?.[1] ?? "1");
    const columns = Number(
      /\/Columns\s+(\d+)/.exec(parameters)?.[1] ?? String(width),
    );
    const bits = Number(
      /\/BitsPerComponent\s+(\d+)/.exec(parameters)?.[1] ?? "8",
    );
    const bytes = Buffer.from(stream, "latin1");
    const data =
      predictor >= 10 && bits === 8
        ? unfilterPng(bytes, columns, colors)
        : bytes;
    images.push({ width, height, data });
  }
  return images;
}

/** 画像を置く変換行列の縦横の倍率を、置かれた順に返す。 */
export function imagePlacements(
  pdf: Buffer,
): Array<{ width: number; height: number; x: number; y: number }> {
  const objects = parseObjects(pdf.toString("latin1"));
  const placements: Array<{ width: number; height: number; x: number; y: number }> = [];
  for (const body of pageBodiesInOrder(objects)) {
    const contents = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    if (contents === null) {
      continue;
    }
    const content = objects.streams.get(Number(contents[1]));
    if (content === undefined) {
      continue;
    }
    for (const match of content.matchAll(
      /([-\d.]+) 0 0 ([-\d.]+) ([-\d.]+) ([-\d.]+) cm\s*\n\s*\/\w+ Do/g,
    )) {
      placements.push({
        width: Number(match[1]),
        height: Math.abs(Number(match[2])),
        x: Number(match[3]),
        y: Number(match[4]),
      });
    }
  }
  return placements;
}


export interface ContentLine {
  /** 1から数えたページ番号。 */
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly x2: number;
  readonly y2: number;
  /** 線の太さ（pt）。 */
  readonly width: number;
  /** 線の色。`SCN`で指定された値。 */
  readonly stroke: string;
}

export interface ContentRect {
  /** 1から数えたページ番号。 */
  readonly page: number;
  readonly x: number;
  /** 紙面の上端から枠の上端までの距離（pt）。`textTopPt`と同じ向き。 */
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** 枠の線の太さ（pt）。 */
  readonly lineWidth: number;
}

/**
 * 内容ストリームに描かれた矩形の枠を返す。`x y w h re`の直後に`S`が続く
 * 形だけを読み、塗りつぶしと曲線は数えない。
 */
export function contentRects(pdf: Buffer): ContentRect[] {
  const objects = parseObjects(pdf.toString("latin1"));
  const rects: ContentRect[] = [];
  for (const [index, body] of pageBodiesInOrder(objects).entries()) {
    const contents = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    if (contents === null) {
      continue;
    }
    const content = objects.streams.get(Number(contents[1]));
    if (content === undefined) {
      continue;
    }
    let pending: Omit<ContentRect, "page" | "lineWidth"> | undefined;
    let lineWidth = 1;
    for (const raw of content.split(/\r?\n/)) {
      const line = raw.trim();
      const rect = /^(-?[\d.]+) (-?[\d.]+) (-?[\d.]+) (-?[\d.]+) re$/.exec(line);
      if (rect !== null) {
        pending = {
          x: Number(rect[1]),
          top: Number(rect[2]),
          width: Number(rect[3]),
          height: Number(rect[4]),
        };
        continue;
      }
      const strokeWidth = /^(-?[\d.]+) w$/.exec(line);
      if (strokeWidth !== null) {
        lineWidth = Number(strokeWidth[1]);
        continue;
      }
      if (line === "S" && pending !== undefined) {
        rects.push({ page: index + 1, lineWidth, ...pending });
        pending = undefined;
      }
    }
  }
  return rects;
}

/**
 * 内容ストリームに引かれた直線を返す。`m`の直後に`l`が続く形だけを読み、
 * 曲線と図形の塗りは数えない。
 */
export function contentLines(pdf: Buffer): ContentLine[] {
  const objects = parseObjects(pdf.toString("latin1"));
  const lines: ContentLine[] = [];
  for (const [index, body] of pageBodiesInOrder(objects).entries()) {
    const contents = /\/Contents\s+(\d+)\s+0\s+R/.exec(body);
    if (contents === null) {
      continue;
    }
    const content = objects.streams.get(Number(contents[1]));
    if (content === undefined) {
      continue;
    }
    let start: { x: number; y: number } | undefined;
    let pending: { x: number; y: number; x2: number; y2: number } | undefined;
    let width = 1;
    let stroke = "";
    for (const raw of content.split(/\r?\n/)) {
      const line = raw.trim();
      const move = /^(-?[\d.]+) (-?[\d.]+) m$/.exec(line);
      if (move !== null) {
        start = { x: Number(move[1]), y: Number(move[2]) };
        continue;
      }
      const to = /^(-?[\d.]+) (-?[\d.]+) l$/.exec(line);
      if (to !== null && start !== undefined) {
        pending = {
          x: start.x,
          y: start.y,
          x2: Number(to[1]),
          y2: Number(to[2]),
        };
        start = undefined;
        continue;
      }
      const strokeWidth = /^(-?[\d.]+) w$/.exec(line);
      if (strokeWidth !== null) {
        width = Number(strokeWidth[1]);
        continue;
      }
      if (/SCN$/.test(line)) {
        stroke = line;
        continue;
      }
      if (line === "S" && pending !== undefined) {
        lines.push({ page: index + 1, ...pending, width, stroke });
        pending = undefined;
      }
    }
  }
  return lines;
}
