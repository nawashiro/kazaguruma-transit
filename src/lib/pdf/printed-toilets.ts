import { isWheelchairAccessibleToilet } from "../location/toilet-accessibility";
import type {
  ToiletOSMElement,
  ToiletWheelchair,
} from "../location/toilet-artifact";
import { GLYPH_PLACEHOLDER } from "./icons";
import type { LngLat } from "./map-projection";
import type { InlineGlyph } from "./typography";

export interface PrintedToiletPoint {
  readonly lat: number;
  readonly lng: number;
}

export interface PrintedToiletCandidate {
  readonly element: ToiletOSMElement;
  readonly lat: number;
  readonly lng: number;
  readonly wheelchair: ToiletWheelchair;
  readonly name: string | null;
}

export type PrintedToiletResolver = (
  point: PrintedToiletPoint,
) => Promise<readonly PrintedToiletCandidate[]>;

export interface PrintedMapToilet {
  readonly element: ToiletOSMElement;
  readonly position: LngLat;
  readonly accessible: boolean;
  readonly name: string | null;
}

export async function resolvePrintedToilets(
  points: readonly PrintedToiletPoint[],
  resolve: PrintedToiletResolver,
): Promise<PrintedMapToilet[]> {
  let lists: readonly (readonly PrintedToiletCandidate[])[];
  try {
    lists = await Promise.all(points.map((point) => resolve(point)));
  } catch {
    return [];
  }

  const seen = new Set<string>();
  const toilets: PrintedMapToilet[] = [];
  for (const candidate of lists.flat()) {
    const key = `${candidate.element.type}/${candidate.element.id}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    toilets.push({
      element: candidate.element,
      position: [candidate.lng, candidate.lat],
      accessible: isWheelchairAccessibleToilet(candidate.wheelchair),
      name: candidate.name,
    });
  }
  return toilets;
}

const TOILET_LEGEND_PLAIN = "トイレ";
const TOILET_LEGEND_ACCESSIBLE = "車いす対応トイレ";

export const TOILET_LEGEND_GLYPHS: readonly InlineGlyph[] = [
  { toilet: "plain" },
  { toilet: "accessible" },
];

export const TOILET_LEGEND_TEXT = `${TOILET_LEGEND_PLAIN}　${TOILET_LEGEND_ACCESSIBLE}`;

export const TOILET_LEGEND = `${GLYPH_PLACEHOLDER}${TOILET_LEGEND_PLAIN}　${GLYPH_PLACEHOLDER}${TOILET_LEGEND_ACCESSIBLE}`;

export function describePrintedToilets(
  toilets: readonly PrintedMapToilet[],
): string | undefined {
  if (toilets.length === 0) {
    return undefined;
  }
  const accessible = toilets.filter((toilet) => toilet.accessible).length;
  const names = [
    ...new Set(
      toilets
        .map((toilet) => toilet.name)
        .filter((name): name is string => name !== null && name.length > 0),
    ),
  ];
  const nameText = names.length > 0 ? `（${names.join("、")}）` : "";
  return `この地図には、トイレが${toilets.length}件あり${nameText}、そのうち車いすで利用できるトイレが${accessible}件あります。`;
}
