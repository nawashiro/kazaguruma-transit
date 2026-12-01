import { SITE_AUDIENCE_TYPE, SITE_DESCRIPTION } from "../site-description";

describe("サイトの説明文", () => {
  it("説明文を正本の値で返す", () => {
    expect(SITE_DESCRIPTION).toBe(
      "障害者・高齢者・支援者を対象に、地域福祉交通を利用した移動計画を支援するウェブアプリケーションです。",
    );
  });

  it("説明の対象を正本の値で返す", () => {
    expect(SITE_AUDIENCE_TYPE).toBe("障害者・高齢者と、その支援者");
  });
});
