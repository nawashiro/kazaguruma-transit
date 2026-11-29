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

/**
 * 階段を通る徒歩区間の警告。道のりに階段があることは、徒歩距離や遠さとは
 * 別の障害なので、独立したバッジにする。文字を含むため色だけに頼らない。
 */
export function StepsWarning({ containsSteps }: { containsSteps?: boolean }) {
  if (!containsSteps) {
    return null;
  }
  return (
    <span className="badge badge-lg whitespace-nowrap badge-warning">階段あり</span>
  );
}

/**
 * 勾配8%超の坂を通る徒歩区間の警告。階段と同じく、道のりの障害として
 * 独立したバッジにする。階段の警告の次の行へ置き、文字で伝える。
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
    <span className="badge badge-lg whitespace-nowrap badge-warning">
      勾配8%超の坂あり
    </span>
  );
}
