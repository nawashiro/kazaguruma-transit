import React from "react";

/**
 * 広い画面での行の幅。行の右端を目的地の写真の右端へ揃えるため、写真の幅
 * （本文の列の3分の2）から、経路図の丸の列16pxと行の余白4pxを引く。
 * 行は丸の列の内側で組むため、この指定がなければ写真より20px右へ出る。
 */
export const ROUTE_ROW_WIDTH_CLASS = "sm:w-[calc(66.667%-0.5833rem)]";

interface StopTimeDisplayProps {
  stopName: string;
  time: string;
  dateTime?: string;
  href?: string;
  className?: string;
  /** 主表示に添える住所。地点の行でだけ使う。 */
  address?: string;
  /** 地点の役割の語。画面に表示せず、地点表記の読み上げ名にだけ加える。 */
  roleLabel?: string;
}

const StopTimeDisplay: React.FC<StopTimeDisplayProps> = ({
  stopName,
  time,
  dateTime,
  href,
  address,
  roleLabel,
}) => {
  const place = (
    <>
      {roleLabel !== undefined && (
        <span className="sr-only">{`${roleLabel} `}</span>
      )}
      {stopName}
      {address !== undefined && (
        <span className="font-normal break-words">{` ${address}`}</span>
      )}
    </>
  );
  return (
    <div
      className={`flex w-full flex-wrap items-center justify-between gap-2 text-base ${ROUTE_ROW_WIDTH_CLASS}`}
    >
      <div className="min-w-0 flex-1 break-words font-bold">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="link">
            {place}
          </a>
        ) : (
          place
        )}
      </div>
      <time className="badge badge-md bg-base-200 text-base-content h-auto shrink-0 p-3 text-base" dateTime={dateTime}>
        {time}
      </time>
    </div>
  );
};

export default StopTimeDisplay;
