/** @jest-environment node */

jest.unmock("fs");

import { warnUnreadableNames } from "../../src/lib/ruby/coverage";
import { collectStopReadings } from "../generate-stop-readings";

describe("停留所名と路線名の読み", () => {
  it("停留所名の語を辞書にできる", async () => {
    const readings = await collectStopReadings([
      "千代田区役所",
      "飯田橋清掃車庫",
      "かがやきプラザ（九段坂病院）",
    ]);

    expect(readings["千代田区役所"]).toBe("ちよだくやくしょ");
    expect(readings["飯田橋"]).toBe("いいだばし");
    expect(readings["清掃"]).toBe("せいそう");
  });

  it("路線名の語を辞書にできる", async () => {
    const readings = await collectStopReadings(["麹町ルート"]);

    expect(readings["麹町ルート"]).toEqual([
      { text: "麹町", reading: "こうじまち" },
      { text: "ルート" },
    ]);
  });

  it("数字を含む語は登録しない", async () => {
    const readings = await collectStopReadings(["アーツ千代田3331"]);

    for (const surface of Object.keys(readings)) {
      expect(surface).not.toMatch(/[0-9０-９]/u);
    }
  });
});

describe("停留所名と路線名の被覆", () => {
  it("1文字の抜けを含む名前を警告する", () => {
    const warn = jest.fn();

    expect(warnUnreadableNames(["千代田区役所", "於"], warn)).toEqual(["於"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("於"));
  });
});
