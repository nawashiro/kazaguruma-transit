/** ルビを振る範囲。`reading`を持つ区間だけに読みを添え、持たない区間は素の文字で組む。 */
export interface RubyRun {
  readonly text: string;
  readonly reading?: string;
}

/** 語の読み。文字列なら語全体、区間の配列ならルビを振る範囲を明示する。 */
export type RubyReading = string | readonly RubyRun[];

/** 表記と読みの対応。 */
export type RubyReadings = Record<string, RubyReading>;
