/** 案内ページの本文を読めないときに投げる。原因と場所をメッセージに含める。 */
export class GuideContentError extends Error {
  readonly source: string;

  constructor(source: string, message: string) {
    super(`${source}: ${message}`);
    this.name = "GuideContentError";
    this.source = source;
  }
}
