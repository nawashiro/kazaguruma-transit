import NoticeCard from "@/components/ui/NoticeCard";
import { SlopeWarning, StepsWarning } from "./WalkDistance";
import RubyText from "@/lib/ruby/RubyText";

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
        <p><RubyText>{`目的地まで徒歩で約${walkMinutes}分・約${Math.round(walkMeters)}mです。`}</RubyText></p>
        <p><RubyText>バスを待つより早く着くかもしれません。</RubyText></p>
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
          className="link w-fit"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          <RubyText>徒歩の経路をGoogleマップで開く
        </RubyText></a>
      </div>
    </NoticeCard>
  );
}
