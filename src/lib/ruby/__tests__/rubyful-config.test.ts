import { CUSTOM_READINGS, buildRubyfulOptions } from "../rubyful-config";

describe("rubyful-config", () => {
  it("誤読が確認できた固有名詞だけを、表記とひらがなの読みで持つ", () => {
    const entries = Object.entries(CUSTOM_READINGS);

    expect(entries.length).toBeGreaterThan(0);
    for (const [surface, reading] of entries) {
      expect(surface).toMatch(/[\u4e00-\u9fff]/);
      expect(reading).toMatch(/^[ぁ-ゖー]+$/);
      expect(reading.length).toBeGreaterThan(0);
    }
  });

  it("代表的な誤読の読みを持つ", () => {
    expect(CUSTOM_READINGS).toMatchObject({
      神保町: "じんぼうちょう",
      番町: "ばんちょう",
      九段: "くだん",
      和泉橋: "いずみばし",
      低床: "ていしょう",
      町名: "ちょうめい",
      町字: "ちょうじ",
      "10月": "じゅうがつ",
      "25日": "にじゅうごにち",
      区内中: "くないじゅう",
      街区: "がいく",
      替: "か",
      両替: "りょうがえ",
      代替: "だいたい",
    });
  });

  it("表記にひらがな・カタカナを含めない", () => {
    for (const surface of Object.keys(CUSTOM_READINGS)) {
      expect(surface).not.toMatch(/[ぁ-ゖァ-ヺー]/);
    }
  });

  it("自動の読みが正しい町名は登録しない", () => {
    for (const surface of ["麹町", "大手町", "神田小川町", "神田司町"]) {
      expect(CUSTOM_READINGS).not.toHaveProperty(surface);
    }
  });

  it("初期化オプションに辞書と既存の設定を渡す", () => {
    const options = buildRubyfulOptions(false);

    expect(options).toMatchObject({
      selector: ".ruby-text",
      defaultDisplay: false,
      observeChanges: true,
      styles: {
        toggleButtonClass: "my-toggle",
        toggleButtonText: { on: "ルビ ON", off: "ルビ OFF" },
      },
      customReadings: CUSTOM_READINGS,
    });
  });
});
