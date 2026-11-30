import { loadGeocodeIndex } from "./geocode-index";
import { resolveGeocodeIndexPath } from "./geocode-index-path";
import { GeocodeSearcher } from "./geocode-search";
import { logger } from "@/utils/logger";

let cachedSearcher: GeocodeSearcher | null = null;

/**
 * 索引は1.4MBあり、要求のたびに読み直す必要はない。索引を更新したら
 * 再起動する前提で、プロセス内に1度だけ読み込む。
 */
export function getGeocodeSearcher(): GeocodeSearcher | null {
  if (cachedSearcher !== null) {
    return cachedSearcher;
  }
  const loaded = loadGeocodeIndex(resolveGeocodeIndexPath());
  if (loaded.status !== "success") {
    logger.error("地点索引を読み込めません:", loaded.error.message);
    return null;
  }
  cachedSearcher = new GeocodeSearcher(loaded.index);
  return cachedSearcher;
}
