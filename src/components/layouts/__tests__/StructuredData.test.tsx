import { buildStructuredData } from "../StructuredData";
import {
  SITE_AUDIENCE_TYPE,
  SITE_DESCRIPTION,
} from "@/lib/site/site-description";

describe("JSON-LDのWebApplication", () => {
  it("descriptionとaudienceを正本へそろえる", () => {
    const structuredData = buildStructuredData();

    expect(structuredData.description).toBe(SITE_DESCRIPTION);
    expect(structuredData.audience.audienceType).toBe(SITE_AUDIENCE_TYPE);
  });

  it("nameとaboutを現在の値のまま返す", () => {
    const structuredData = buildStructuredData();

    expect(structuredData.name).toBe("風ぐるま乗換案内【非公式】");
    expect(structuredData.about.name).toBe("風ぐるま");
    expect(structuredData.about.description).toBe(
      "千代田区の地域福祉交通バスサービス",
    );
    expect(structuredData.about.areaServed.name).toBe("千代田区");
  });
});
