import { WALK_WARNING_LABEL, walkAccessLevel } from "@/lib/transit/walk-access-level";

/** 徒歩距離をメートルの整数で示す。距離が分からないときは何も描かない。 */
export function WalkDistance({ walkMeters }: { walkMeters?: number }) {
  if (walkMeters === undefined) {
    return null;
  }
  return <span className="whitespace-nowrap">{Math.round(walkMeters)}m</span>;
}

/**
 * 徒歩距離に応じた警告。色だけで伝えないよう、警告の文字を必ず含める。
 * 遠すぎる候補も一覧から消さず、選べない理由として読める形で残す。
 */
export function WalkWarning({ walkMeters }: { walkMeters?: number }) {
  if (walkMeters === undefined) {
    return null;
  }
  const level = walkAccessLevel(walkMeters);
  if (level === "near") {
    return null;
  }
  return (
    <span
      className={
        level === "tooFar"
          ? "badge badge-lg whitespace-nowrap badge-neutral"
          : "badge badge-lg whitespace-nowrap badge-warning"
      }
    >
      {WALK_WARNING_LABEL[level]}
    </span>
  );
}

/** 階段と坂の警告の文言。バッジは種別、説明は同じ行で何があるかを述べる。 */
export const STEPS_WARNING = {
  badge: "階段",
  description: "この道には1つ以上の階段があります。",
} as const;

export const SLOPE_WARNING = {
  badge: "坂道",
  description: "この道には勾配8%を超える坂があります。",
} as const;

/**
 * 道のりの障害のバッジと説明文。バッジは折り返さず、説明文だけが折り返す。
 * 説明文の文字は16px以上を保つ。
 */
function ObstacleWarning({
  badge,
  description,
}: {
  badge: string;
  description: string;
}) {
  return (
    <>
      <span className="badge badge-lg shrink-0 whitespace-nowrap badge-warning">
        {badge}
      </span>
      <span>{description}</span>
    </>
  );
}

/**
 * 階段を通る徒歩区間の警告。道のりに階段があることは、徒歩距離や遠さとは
 * 別の障害なので、独立した行にする。文字を含むため色だけに頼らない。
 */
export function StepsWarning({ containsSteps }: { containsSteps?: boolean }) {
  if (!containsSteps) {
    return null;
  }
  return (
    <ObstacleWarning
      badge={STEPS_WARNING.badge}
      description={STEPS_WARNING.description}
    />
  );
}

/**
 * 勾配8%超の坂を通る徒歩区間の警告。階段と同じく、道のりの障害として
 * 独立した行にする。階段の警告の次の行へ置き、文字で伝える。
 */
export function SlopeWarning({
  containsSteepSlope,
}: {
  containsSteepSlope?: boolean;
}) {
  if (!containsSteepSlope) {
    return null;
  }
  return (
    <ObstacleWarning
      badge={SLOPE_WARNING.badge}
      description={SLOPE_WARNING.description}
    />
  );
}
