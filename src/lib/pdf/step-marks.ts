import type * as fontkit from "fontkit";

/**
 * 地図のマーカーに置く、行く順番の数字の輪郭。
 *
 * 図形の座標系は`icons.ts`のアイコンと同じ24×24で、yは下向き。SVGでは
 * `<g>`の`translate`と`scale`、pdfkitでは`translate`と`scale`で写す。
 *
 * 数字は紙面の書体から取り出す。地図の画像を作る`sharp`は実行環境の書体を
 * 使うため、`<text>`をSVGに置くと紙面と別の字形になるか、書体の無い
 * `node:22-slim`で描けなくなる。組版で読み込む書体の字形を使えば、地図と
 * 見出しの番号が同じ形になる。
 */

/** 図形を置く座標系の一辺。 */
export const STEP_BOX = 24;

/** 箱の中で数字が占める高さ。丸の縁との間に余白を残す。 */
export const STEP_DIGIT_HEIGHT = 15;

/** 1つの書体から取り出した輪郭。1枚の紙面で同じ番号を2回以上引くため覚える。 */
const cache = new WeakMap<object, Map<number, string>>();

function assertStep(step: number): void {
  if (!Number.isInteger(step) || step < 1) {
    throw new Error(`番号は1以上の整数でなければなりません: ${step}`);
  }
}

/** 小数の座標を、余分な桁の無い文字列にする。 */
function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toString();
}

/**
 * 数字の輪郭を、`STEP_BOX`の箱の中央へ`STEP_DIGIT_HEIGHT`の高さで収めた
 * SVGのパス文字列で返す。2桁以上でも、書体の送り幅で横に並べて箱の中央へ置く。
 *
 * 番号は`1`以上の整数だけを受け付ける。番号は紙面が自分で割り振る値で、
 * 利用者の入力から来ない。欠けた番号のまま組むと、どの地点か分からない丸が
 * 刷られるため、黙って描かずに例外にする。
 */
export function stepMarkPath(font: fontkit.Font, step: number): string {
  assertStep(step);
  const remembered = cache.get(font);
  const cached = remembered?.get(step);
  if (cached !== undefined) {
    return cached;
  }

  const glyphs = font.layout(String(step)).glyphs;
  if (glyphs.length === 0) {
    throw new Error(`字形の無い番号です: ${step}`);
  }

  const minX = Math.min(...glyphs.map((glyph) => glyph.path.bbox.minX));
  const minY = Math.min(...glyphs.map((glyph) => glyph.path.bbox.minY));
  const maxY = Math.max(...glyphs.map((glyph) => glyph.path.bbox.maxY));
  const height = maxY - minY;
  if (height <= 0) {
    throw new Error(`字形の高さがありません: ${step}`);
  }

  const advance = glyphs.reduce((total, glyph) => total + glyph.advanceWidth, 0);
  const scale = STEP_DIGIT_HEIGHT / height;
  const centerX = minX + advance / 2;
  const centerY = (minY + maxY) / 2;
  const x = (value: number) =>
    formatNumber((value - centerX) * scale + STEP_BOX / 2);
  const y = (value: number) =>
    formatNumber(STEP_BOX / 2 - (value - centerY) * scale);

  const parts: string[] = [];
  let offsetX = 0;
  for (const glyph of glyphs) {
    for (const command of glyph.path.commands) {
      switch (command.command) {
        case "moveTo":
          parts.push(`M${x(command.args[0] + offsetX)} ${y(command.args[1])}`);
          break;
        case "lineTo":
          parts.push(`L${x(command.args[0] + offsetX)} ${y(command.args[1])}`);
          break;
        case "quadraticCurveTo":
          parts.push(
            `Q${x(command.args[0] + offsetX)} ${y(command.args[1])} ${x(command.args[2] + offsetX)} ${y(command.args[3])}`,
          );
          break;
        case "bezierCurveTo":
          parts.push(
            `C${x(command.args[0] + offsetX)} ${y(command.args[1])} ${x(command.args[2] + offsetX)} ${y(command.args[3])} ${x(command.args[4] + offsetX)} ${y(command.args[5])}`,
          );
          break;
        case "closePath":
          parts.push("Z");
          break;
      }
    }
    offsetX += glyph.advanceWidth;
  }

  const data = parts.join("");
  const next = remembered ?? new Map<number, string>();
  next.set(step, data);
  cache.set(font, next);
  return data;
}
