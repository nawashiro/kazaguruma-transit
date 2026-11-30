import React from "react";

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
    <div className="flex flex-wrap items-center justify-between gap-2 text-base sm:justify-start">
      <div className="min-w-0 flex-1 break-words font-bold sm:w-72 sm:flex-none">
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
