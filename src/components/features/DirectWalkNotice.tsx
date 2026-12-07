import NoticeCard from "@/components/ui/NoticeCard";
import { SlopeWarning, StepsWarning } from "./WalkDistance";

interface DirectWalkNoticeProps {
  /** 徒歩の所要時間（分）。 */
  walkMinutes: number;
  /** 徒歩距離（メートル）。表示の直前に整数へ丸める。 */
  walkMeters: number;
  /** 徒歩の経路を開くリンク。 */
  href: string;
  /** 徒歩経路が階段を通るか。 */
  hasSteps?: boolean;
  /** 徒歩経路が勾配8%超の坂を通るか。 */
  hasSteepSlope?: boolean;
}

/**
 * バスを待つより歩いたほうが早いかもしれないことを知らせるカード。
 * バスの経路は下にそのまま残し、選ぶのは利用者に委ねる。
 */
export default function DirectWalkNotice({
  walkMinutes,
  walkMeters,
  href,
  hasSteps,
  hasSteepSlope,
}: DirectWalkNoticeProps) {
  return (
    <NoticeCard headingId="direct-walk-heading" title="徒歩のご提案">
      <div className="flex flex-col gap-2 text-base">
        <p className="ruby-text">{`目的地まで徒歩で約${walkMinutes}分・約${Math.round(walkMeters)}mです。`}</p>
        <p className="ruby-text">バスを待つより早く着くかもしれません。</p>
        {hasSteps === true && (
          <p className="flex items-center gap-2">
            <StepsWarning containsSteps={hasSteps} />
          </p>
        )}
        {hasSteepSlope === true && (
          <p className="flex items-center gap-2">
            <SlopeWarning containsSteepSlope={hasSteepSlope} />
          </p>
        )}
        <a
          className="link w-fit ruby-text"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          徒歩の経路をGoogleマップで開く
        </a>
      </div>
    </NoticeCard>
  );
}
