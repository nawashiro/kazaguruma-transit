import { imageLicenseLabel } from "@/lib/location/image-license";
import {
  isAbsoluteHttpUrl,
  resolveLocationImage,
  toLocationImageSrcSet,
} from "@/lib/location/location-image";

export const LOCATION_IMAGE_SIZES = "(min-width: 896px) 864px, calc(100vw - 32px)";
export const COMPACT_LOCATION_IMAGE_SIZES =
  "(min-width: 896px) 576px, calc((100vw - 32px) * 2 / 3)";

interface LocationImageFigureProps {
  location: Parameters<typeof resolveLocationImage>[0];
  /** 詳細ページの先頭写真は即時、結果ページの写真は遅延で読む。 */
  loading?: "eager" | "lazy";
  /** 経路結果では施設名の下で読みやすい幅に抑える。 */
  compact?: boolean;
}

/** 場所詳細と経路結果で共有する派生画像と帰属の表示。 */
export function LocationImageFigure({
  location,
  loading = "eager",
  compact = false,
}: LocationImageFigureProps) {
  const image = resolveLocationImage(location);
  if (image === null) {
    return null;
  }

  return (
    <figure
      className={
        compact
          ? "relative w-2/3 overflow-hidden"
          : "relative w-full overflow-hidden"
      }
    >
      <img
        src={image.variants[image.variants.length - 1].path}
        srcSet={toLocationImageSrcSet(image)}
        sizes={compact ? COMPACT_LOCATION_IMAGE_SIZES : LOCATION_IMAGE_SIZES}
        width={image.width}
        height={image.height}
        loading={loading}
        fetchPriority={loading === "eager" ? "high" : "auto"}
        decoding="async"
        alt=""
        className="h-full w-full rounded-xl object-cover aspect-[4/3]"
      />
      <figcaption className="mt-2 text-base">
        {image.creator !== undefined ? `${image.creator}・` : "作者不明・"}
        {isAbsoluteHttpUrl(image.license) ? (
          <a
            href={image.license}
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            {imageLicenseLabel(image.license)}
            <span className="sr-only">（新しいタブで開きます）</span>
          </a>
        ) : (
          imageLicenseLabel(image.license)
        )}
      </figcaption>
    </figure>
  );
}
