/** @jest-environment node */

import zlib from "node:zlib";

import PDFDocument from "pdfkit";
import { Accessibility, Toilet } from "lucide";

import {
  GLYPH_PLACEHOLDER,
  HEADING_MARKER_SIZE,
  MARKER_DIAMETER,
  MARKER_ICON_SIZE,
  drawIcon,
  drawMarkerGlyph,
  drawStepMark,
  drawToiletGlyph,
  iconFor,
  iconSvg,
  markerGlyphSvg,
  stepMarkerSvg,
  toiletIconFor,
  toiletMarkerSvg,
} from "../icons";

describe("iconSvg", () => {
  it("図形を24単位から与えた一辺へ拡大する", () => {
    const svg = iconSvg(iconFor("stop"), {
      size: 40,
      color: "#ffffff",
      strokeWidth: 2.4,
    });

    expect(svg).toContain("scale(1.6666666666666667)");
    expect(svg).toContain("translate(-20 -20)");
  });

  it("拡大しても線の太さを保つ", () => {
    const svg = iconSvg(iconFor("place"), {
      size: 48,
      color: "#111111",
      strokeWidth: 2.4,
    });

    expect(svg).toContain('stroke-width="1.2"');
  });

  it("`viewBox`を付けない。`g`は`viewBox`を受け付けない", () => {
    const svg = iconSvg(iconFor("stop"), {
      size: 34,
      color: "#ffffff",
      strokeWidth: 2.4,
    });

    expect(svg).not.toContain("viewBox");
  });
});

describe("markerGlyphSvg", () => {
  it("アイコンの中心を円の中心に置く", () => {
    const svg = markerGlyphSvg([100, 200], "stop", MARKER_DIAMETER, MARKER_ICON_SIZE);

    expect(svg).toContain('transform="translate(100.00 200.00)"');
    expect(svg).toContain(`translate(${-MARKER_ICON_SIZE / 2} ${-MARKER_ICON_SIZE / 2})`);
  });

  it("アイコンを円の内側に収める", () => {
    expect(MARKER_ICON_SIZE).toBeLessThan(MARKER_DIAMETER);
    expect(MARKER_ICON_SIZE).toBeGreaterThan(MARKER_DIAMETER * 0.6);
  });

  it("停留所は黒地に白、地点は白地に黒で描く", () => {
    const stop = markerGlyphSvg([0, 0], "stop", MARKER_DIAMETER, MARKER_ICON_SIZE);
    const place = markerGlyphSvg([0, 0], "place", MARKER_DIAMETER, MARKER_ICON_SIZE);

    expect(stop).toContain('fill="#111111"');
    expect(stop).toContain('stroke="#ffffff"');
    expect(place).toContain('fill="#ffffff"');
    expect(place).toContain('stroke="#111111"');
  });
});

/** 文書に図形を描き、内容ストリームを返す。 */
async function drawOnDocument(
  draw: (doc: PDFKit.PDFDocument) => void,
): Promise<string> {
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) =>
    doc.on("end", () => resolve()),
  );
  draw(doc);
  doc.end();
  await finished;

  const raw = Buffer.concat(chunks).toString("latin1");
  const stream = /stream\r?\n([\s\S]*?)endstream/.exec(raw);
  if (stream === null) {
    return "";
  }
  try {
    return zlib.inflateSync(Buffer.from(stream[1], "latin1")).toString("latin1");
  } catch {
    return stream[1];
  }
}

describe("drawIcon", () => {
  it("図形の座標を一辺の倍率で拡大する", async () => {
    const content = await drawOnDocument((doc) => {
      drawIcon(doc, iconFor("stop"), {
        x: 100,
        y: 100,
        size: 40,
        color: "#000000",
        strokeWidth: 2.4,
      });
    });

    expect(content).toContain("1.666667 0 0 1.666667 0 0 cm");
    expect(content).toContain("1 0 0 1 80 80 cm");
  });

  it("円の図形をストロークで描く", async () => {
    const content = await drawOnDocument((doc) => {
      drawIcon(doc, iconFor("place"), {
        x: 100,
        y: 100,
        size: 40,
        color: "#000000",
        strokeWidth: 2.4,
      });
    });

    expect(content).toContain(" c");
    expect(content).toContain("S");
  });
});

describe("drawMarkerGlyph", () => {
  it("見出しの印は、地図のマーカーと同じ大きさの円で囲む", async () => {
    const content = await drawOnDocument((doc) => {
      drawMarkerGlyph(doc, "stop", { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    expect(content).toContain("4 w");
  });

  it("地点の印は白地に黒の縁で囲む", async () => {
    const content = await drawOnDocument((doc) => {
      drawMarkerGlyph(doc, "place", { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    expect(content).toContain("1 1 1 scn");
    expect(content).toContain("0.06666666666666667 0.06666666666666667 0.06666666666666667 SCN");
    expect(content).toContain("B");
  });
});

describe("stepMarkerSvg", () => {
  it("数字の輪郭を、丸の中心へ同じ比率で置く", () => {
    const svg = stepMarkerSvg([100, 200], "M1 1L2 2Z", MARKER_DIAMETER, MARKER_ICON_SIZE);

    expect(svg).toContain('transform="translate(100.00 200.00)"');
    expect(svg).toContain(`translate(${-MARKER_ICON_SIZE / 2} ${-MARKER_ICON_SIZE / 2})`);
    expect(svg).toContain(`scale(${MARKER_ICON_SIZE / 24})`);
    expect(svg).toContain('d="M1 1L2 2Z"');
  });

  it("外側の円を、渡した直径で描く", () => {
    const svg = stepMarkerSvg([0, 0], "M1 1Z", MARKER_DIAMETER, MARKER_ICON_SIZE);

    expect(svg).toContain(`r="${MARKER_DIAMETER / 2}"`);
  });

  it("白地に黒い縁と黒い数字で描く", () => {
    const svg = stepMarkerSvg([0, 0], "M1 1Z", MARKER_DIAMETER, MARKER_ICON_SIZE);

    expect(svg).toContain(
      `<circle r="${MARKER_DIAMETER / 2}" fill="#ffffff" stroke="#111111" stroke-width="${(MARKER_DIAMETER * 0.11).toFixed(2)}"/>`,
    );
    expect(svg).toContain('fill="#111111">');
  });
});

describe("drawStepMark", () => {
  it("白い丸に黒い縁を付け、黒い数字を塗る", async () => {
    const content = await drawOnDocument((doc) => {
      drawStepMark(doc, "M1 1L2 2Z", { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    expect(content).toContain("1 1 1 scn");
    expect(content).toContain("0.06666666666666667 0.06666666666666667 0.06666666666666667 SCN");
    expect(content).toContain("B");
    expect(content).toContain("0.06666666666666667 0.06666666666666667 0.06666666666666667 scn");
    expect(content).toContain("f");
  });

  it("数字を丸の中心へ拡大して置く", async () => {
    const content = await drawOnDocument((doc) => {
      drawStepMark(doc, "M1 1Z", { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    const scale = HEADING_MARKER_SIZE / 24;

    expect(content).toContain(`1 0 0 1 ${30 - HEADING_MARKER_SIZE / 2} ${30 - HEADING_MARKER_SIZE / 2} cm`);
    expect(content).toContain(`${scale.toFixed(6).replace(/0+$/, "")} 0 0 ${scale.toFixed(6).replace(/0+$/, "")} 0 0 cm`);
  });
});

describe("GLYPH_PLACEHOLDER", () => {
  it("書体に無い文字を使う。本文の字と取り違えない", () => {
    expect(GLYPH_PLACEHOLDER).toBe("\uFFFC");
    expect(GLYPH_PLACEHOLDER.length).toBe(1);
  });
});

describe("toiletMarkerSvg", () => {
  it("便器と車いすの絵を使い分ける", () => {
    expect(toiletIconFor(false)).toBe(Toilet);
    expect(toiletIconFor(true)).toBe(Accessibility);
  });

  it("白地に黒の縁の角丸四角に絵を置く", () => {
    const svg = toiletMarkerSvg(
      [100, 200],
      true,
      MARKER_DIAMETER,
      MARKER_ICON_SIZE,
    );

    expect(svg).toContain('transform="translate(100.00 200.00)"');
    const rect = /<rect [^>]*\/>/.exec(svg)?.[0] ?? "";
    expect(rect).toContain('fill="#ffffff"');
    expect(rect).toContain('stroke="#111111"');
    expect(rect).toContain(`width="${MARKER_DIAMETER}"`);
    expect(rect).toContain(`height="${MARKER_DIAMETER}"`);
    expect(rect).toMatch(/rx="[1-9][0-9.]*"/);
    expect(svg).toContain('fill="none"');
    expect(svg).not.toContain('fill="#111111"');
  });

  it("絵を四角の内側に収める", () => {
    const svg = toiletMarkerSvg(
      [0, 0],
      false,
      MARKER_DIAMETER,
      MARKER_ICON_SIZE,
    );

    expect(svg).toContain(
      `translate(${-MARKER_ICON_SIZE / 2} ${-MARKER_ICON_SIZE / 2})`,
    );
    expect(svg).not.toContain("viewBox");
  });
});

describe("drawToiletGlyph", () => {
  it("白地に黒の縁の角丸四角と黒い絵を置く", async () => {
    const content = await drawOnDocument((doc) => {
      drawToiletGlyph(doc, true, { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    expect(content).toContain("1 1 1 scn");
    expect(content).toContain(
      "0.06666666666666667 0.06666666666666667 0.06666666666666667 SCN",
    );
    expect(content).toContain("B");
    expect(content).toContain(" c");
  });

  it("車いすと便器の絵を描き分ける", async () => {
    const accessible = await drawOnDocument((doc) => {
      drawToiletGlyph(doc, true, { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });
    const plain = await drawOnDocument((doc) => {
      drawToiletGlyph(doc, false, { x: 30, y: 30, size: HEADING_MARKER_SIZE });
    });

    expect(accessible).not.toBe(plain);
  });
});
