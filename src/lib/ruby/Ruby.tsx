import { Fragment } from "react";

import { annotateRuby } from "./annotate";

interface RubyProps {
  /** ルビを振る文字列。 */
  text: string;
}

/**
 * 読み辞書の語にルビを組む。読みを持つ区間があるときだけ、1つのインライン要素で
 * 包む。DaisyUIのflexコンポーネントでは子要素が複数のflex項目に分かれない。
 */
export default function Ruby({ text }: RubyProps) {
  const runs = annotateRuby(text);
  if (!runs.some((run) => run.reading !== undefined)) {
    return <>{text}</>;
  }

  return (
    <span>
      {runs.map((run, index) =>
        run.reading === undefined ? (
          <Fragment key={index}>{run.text}</Fragment>
        ) : (
          <ruby key={index}>
            {run.text}
            <rt aria-hidden="true">{run.reading}</rt>
          </ruby>
        ),
      )}
    </span>
  );
}
