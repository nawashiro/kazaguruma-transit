import type { LocationImageData } from "@/lib/location/location-image";
import type { WheelchairTag } from "@/lib/location/wheelchair-status";

/** 結果ページで経路の下に表示する目的地の施設情報。 */
export interface RouteDestinationFacility {
  id: string;
  name: string;
  lat: number;
  lng: number;
  imageUri?: string;
  imageCreator?: string;
  imageLicense?: string;
  image?: LocationImageData;
  relatedPages: Array<{ name: string; url: string }>;
  osmElement: { type: "node" | "way" | "relation"; id: number };
  wheelchair: WheelchairTag;
}
