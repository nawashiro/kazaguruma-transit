import React from "react";
import RubyText from "@/lib/ruby/RubyText";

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
  /** 主表示をルビ対象にするか。地点索引から得た名前を出す地点行ではfalseにする。 */
  rubyStopName?: boolean;
  /** 地点名の下に添える内容。時刻の行とは分けず、同じ左列に置く。 */
  children?: React.ReactNode;
}

const StopTimeDisplay: React.FC<StopTimeDisplayProps> = ({
  stopName,
  time,
  dateTime,
  href,
  address,
  roleLabel,
  rubyStopName = true,
  children,
}) => {
  const place = (
    <>
      {roleLabel !== undefined && (
        <span className="sr-only">{`${roleLabel} `}</span>
      )}
      <span className="break-words">
        {rubyStopName ? <RubyText>{stopName}</RubyText> : stopName}
      </span>
      {address !== undefined && (
        <span className="font-normal break-words">{` ${address}`}</span>
      )}
    </>
  );
  return (
    <div
      className="flex w-full max-w-xl flex-wrap items-center justify-between gap-2 text-base"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="break-words font-bold">
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="link">
              {place}
            </a>
          ) : (
            place
          )}
        </div>
        {children && <div className="break-words font-normal">{children}</div>}
      </div>
      <time className="badge badge-md bg-base-200 text-base-content h-auto shrink-0 p-3 text-base" dateTime={dateTime}>{time}</time>
    </div>
  );
};

export default StopTimeDisplay;
