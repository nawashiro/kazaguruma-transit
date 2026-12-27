/**
 * ウェブの結果ページとMCPの経路PDFツールが共有する、経路の紙面の要求の組み立て。
 */
import type { PostWithStats } from "@/types/discussion";
import type {
  GeneratePdfRequest,
  PdfPlaceDisplay,
  PdfRouteInfo,
  PdfStopInfo,
} from "./request";

export interface RoutePdfPlaceInput {
  role: "origin" | "destination";
  label: string;
  address?: string;
  labelFromLocationIndex?: boolean;
}

export interface RoutePdfExportInput {
  originStop: PdfStopInfo;
  destinationStop: PdfStopInfo;
  routes: PdfRouteInfo[];
  type: "direct" | "transfer" | "none";
  transfers: number;
  originLat?: number;
  originLng?: number;
  destLat?: number;
  destLng?: number;
  selectedDateTime?: string;
  memoData?: Map<string, PostWithStats>;
  walkPaths?: {
    originToStop?: Array<[number, number]>;
    stopToDestination?: Array<[number, number]>;
  };
  originPlace?: RoutePdfPlaceInput;
  destinationPlace?: RoutePdfPlaceInput;
  originWalkMeters?: number;
  destinationWalkMeters?: number;
  originWalkHasSteps?: boolean;
  destinationWalkHasSteps?: boolean;
  originWalkHasSteepSlope?: boolean;
  destinationWalkHasSteepSlope?: boolean;
}

function toPlaceDisplay(
  place: RoutePdfPlaceInput | undefined,
): (PdfPlaceDisplay & { role?: "origin" | "destination" }) | undefined {
  if (place === undefined) return undefined;
  return {
    label: place.label,
    ...(place.address === undefined ? {} : { address: place.address }),
    ...(place.labelFromLocationIndex === undefined
      ? {}
      : { labelFromLocationIndex: place.labelFromLocationIndex }),
    ...(place.role === undefined ? {} : { role: place.role }),
  };
}

function memoRecord(
  memoData: Map<string, PostWithStats>,
): NonNullable<GeneratePdfRequest["memoData"]> {
  return Object.fromEntries(
    [...memoData.entries()].map(([key, post]) => [
      key,
      {
        id: post.id,
        content: post.content,
        busStopTag: post.busStopTag ?? "",
        evaluationStats: {
          positiveCount: post.evaluationStats.positive,
          negativeCount: post.evaluationStats.negative,
          score: post.evaluationStats.score,
        },
      },
    ]),
  );
}

/** 画面のpropsとMCPの結果のどちらからでも、送信本文と同じ形の要求を作る。 */
export function buildRoutePdfRequest(
  input: RoutePdfExportInput,
): GeneratePdfRequest {
  const originPlace = toPlaceDisplay(input.originPlace);
  const destinationPlace = toPlaceDisplay(input.destinationPlace);
  const request: GeneratePdfRequest = {
    originStop: input.originStop,
    destinationStop: input.destinationStop,
    routes: input.routes,
    type: input.type,
    transfers: input.transfers,
    ...(input.originLat === undefined ? {} : { originLat: input.originLat }),
    ...(input.originLng === undefined ? {} : { originLng: input.originLng }),
    ...(input.destLat === undefined ? {} : { destLat: input.destLat }),
    ...(input.destLng === undefined ? {} : { destLng: input.destLng }),
    ...(input.selectedDateTime === undefined
      ? {}
      : { selectedDateTime: input.selectedDateTime }),
    ...(input.walkPaths === undefined ? {} : { walkPaths: input.walkPaths }),
    ...(input.memoData === undefined
      ? {}
      : { memoData: memoRecord(input.memoData) }),
    ...(originPlace === undefined ? {} : { originPlace }),
    ...(destinationPlace === undefined ? {} : { destinationPlace }),
    ...(input.originWalkMeters === undefined
      ? {}
      : { originWalkMeters: input.originWalkMeters }),
    ...(input.destinationWalkMeters === undefined
      ? {}
      : { destinationWalkMeters: input.destinationWalkMeters }),
    ...(input.originWalkHasSteps === undefined
      ? {}
      : { originWalkHasSteps: input.originWalkHasSteps }),
    ...(input.destinationWalkHasSteps === undefined
      ? {}
      : { destinationWalkHasSteps: input.destinationWalkHasSteps }),
    ...(input.originWalkHasSteepSlope === undefined
      ? {}
      : { originWalkHasSteepSlope: input.originWalkHasSteepSlope }),
    ...(input.destinationWalkHasSteepSlope === undefined
      ? {}
      : {
          destinationWalkHasSteepSlope: input.destinationWalkHasSteepSlope,
        }),
  };
  return request;
}
