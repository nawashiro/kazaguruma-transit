/**
 * pdfkitの型定義が、構造要素の子に関数を渡す形と`bbox`を表せていない。
 * 実装はどちらも受け付けるため、呼び出し側でこの型を使って縁を整える。
 *
 * pdfkit 0.21の`struct()`は`children`に関数を許し、`pdfkit.org/docs/
 * accessibility.html`の`Figure`は`bbox`を要求する。型定義（@types/pdfkit
 * 0.17.7）はそこまで追えていない。
 */

import type PDFKit from "pdfkit";

export type StructureChild =
  | PDFKit.PDFStructureElement
  | (() => void)
  | Array<PDFKit.PDFStructureElement | (() => void)>;

export interface StructureOptions {
  readonly title?: string;
  readonly lang?: string;
  readonly alt?: string;
  readonly expanded?: string;
  readonly actual?: string;
  readonly bbox?: readonly [number, number, number, number];
  readonly placement?: "Block" | "Inline";
}

export interface StructureApi {
  struct(
    type: string,
    options?: StructureOptions,
    children?: StructureChild,
  ): PDFKit.PDFStructureElement;
  addStructure(element: PDFKit.PDFStructureElement): unknown;
}

/** 型定義のずれを1か所に閉じ込める。 */
export function structureApi(document: unknown): StructureApi {
  return document as StructureApi;
}
