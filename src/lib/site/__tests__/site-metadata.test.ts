import { createSiteMetadata } from "../site-metadata";
import { SITE_DESCRIPTION } from "../site-description";

const APP_URL = "https://example.test";

describe("サイトのmetadata", () => {
  it("3つの説明文を正本へそろえる", () => {
    const metadata = createSiteMetadata(APP_URL);

    expect(metadata.description).toBe(SITE_DESCRIPTION);
    expect(metadata.openGraph?.description).toBe(SITE_DESCRIPTION);
    expect(metadata.twitter?.description).toBe(SITE_DESCRIPTION);
  });

  it("titleとkeywordsとcanonicalを現在の値のまま返す", () => {
    const metadata = createSiteMetadata(APP_URL);

    expect(metadata.title).toBe("風ぐるま乗換案内【非公式】");
    expect(metadata.keywords).toBe(
      "風ぐるま, 千代田区, 福祉交通, 乗換案内, 時刻表, バス, 地域交通, バリアフリー",
    );
    expect(metadata.openGraph?.title).toBe("風ぐるま乗換案内【非公式】");
    expect(metadata.twitter?.title).toBe("風ぐるま乗換案内【非公式】");
    expect(metadata.alternates?.canonical).toBe(APP_URL);
  });

  it("appUrlが空ならcanonicalとopenGraph.urlを省略する", () => {
    const metadata = createSiteMetadata("");

    expect(metadata.alternates?.canonical).toBeUndefined();
    expect(metadata.openGraph?.url).toBeUndefined();
  });
});
