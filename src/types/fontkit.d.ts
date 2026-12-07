declare module "fontkit" {
  export type PathCommand =
    | { command: "moveTo"; args: number[] }
    | { command: "lineTo"; args: number[] }
    | { command: "quadraticCurveTo"; args: number[] }
    | { command: "bezierCurveTo"; args: number[] }
    | { command: "closePath" };

  export interface FontPath {
    readonly commands: PathCommand[];
    readonly bbox: {
      readonly minX: number;
      readonly minY: number;
      readonly maxX: number;
      readonly maxY: number;
    };
  }

  export interface FontLayout {
    advanceWidth: number;
    glyphs: FontGlyph[];
  }

  export interface FontGlyph {
    id: number;
    readonly advanceWidth: number;
    readonly path: FontPath;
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
