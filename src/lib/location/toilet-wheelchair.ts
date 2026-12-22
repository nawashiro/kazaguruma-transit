import type { ToiletWheelchair } from "./toilet-artifact";
import {
  isWheelMapElement,
  wheelchairReferenceUrl,
  type OsmElementRef,
} from "./wheelchair-status";

export type ToiletWheelchairState =
  | "車いす対応"
  | "一部対応"
  | "非対応"
  | "情報なし";

export interface ToiletWheelchairStatus {
  state: ToiletWheelchairState;
  isKnown: boolean;
  referenceUrl: string;
  linkLabelMain: "車いす情報を編集する" | "車いす情報を追加する";
  linkLabelSub: "（WheelMapを開きます）" | "（OpenStreetMapを開きます）";
}

export function getToiletWheelchairStatus(
  wheelchair: ToiletWheelchair | string | undefined,
  element: OsmElementRef,
): ToiletWheelchairStatus {
  const state: ToiletWheelchairState =
    wheelchair === "yes"
      ? "車いす対応"
      : wheelchair === "limited"
        ? "一部対応"
        : wheelchair === "no"
          ? "非対応"
          : "情報なし";
  const isKnown = state !== "情報なし";
  const useWheelMap = isWheelMapElement(element);
  return {
    state,
    isKnown,
    referenceUrl: wheelchairReferenceUrl(element),
    linkLabelMain: isKnown ? "車いす情報を編集する" : "車いす情報を追加する",
    linkLabelSub: useWheelMap
      ? "（WheelMapを開きます）"
      : "（OpenStreetMapを開きます）",
  };
}
