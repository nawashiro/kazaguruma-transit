import type { ToiletWheelchair } from "./toilet-artifact";

export function isWheelchairAccessibleToilet(
  wheelchair: ToiletWheelchair,
): boolean {
  return wheelchair === "yes" || wheelchair === "limited";
}
