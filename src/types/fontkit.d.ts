declare module "fontkit" {
  export interface FontLayout {
    advanceWidth: number;
  }

  export interface FontGlyph {
    id: number;
  }

  export interface Font {
    readonly postscriptName: string;
    readonly unitsPerEm: number;
    readonly ascent: number;
    readonly descent: number;
    readonly numGlyphs: number;
    layout(text: string): FontLayout;
    glyphForCodePoint(codePoint: number): FontGlyph;
    hasGlyphForCodePoint(codePoint: number): boolean;
  }

  export function create(buffer: Uint8Array | Buffer): Font;
  export function open(path: string): Promise<Font>;
  export function openSync(path: string): Font;
}
