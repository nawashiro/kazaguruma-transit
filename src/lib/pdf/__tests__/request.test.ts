/** @jest-environment node */

import {
  formatSheetDate,
  formatSheetTime,
  shiftSheetTime,
  timeToMinutes,
} from "../request";

describe("formatSheetDate", () => {
  it("検索日時の日付をそのまま組む", () => {
    expect(formatSheetDate("2026-12-01T08:00")).toBe("2026年12月1日（火）");
  });

  it("タイムゾーン付きでも、書かれた日付を変えない", () => {
    expect(formatSheetDate("2026-12-01T00:30:00+09:00")).toBe(
      "2026年12月1日（火）",
    );
    expect(formatSheetDate("2026-12-01T23:30:00+09:00")).toBe(
      "2026年12月1日（火）",
    );
  });

  it("読めない表記では現在の日付を使う", () => {
    expect(formatSheetDate("あした")).toMatch(/^\d{4}年\d{1,2}月\d{1,2}日（.）$/);
  });
});

describe("formatSheetTime", () => {
  it("秒を落とし、時と分を漢字で組む", () => {
    expect(formatSheetTime("08:45:00")).toBe("8時45分");
    expect(formatSheetTime("09:12")).toBe("9時12分");
  });

  it("分が0でも時だけに略さない", () => {
    expect(formatSheetTime("09:00")).toBe("9時0分");
  });

  it("時刻がなければ何も返さない", () => {
    expect(formatSheetTime(undefined)).toBeUndefined();
  });

  it("読めない表記は時刻不明にする", () => {
    expect(formatSheetTime("abc")).toBe("時刻不明");
    expect(formatSheetTime("時刻不明")).toBe("時刻不明");
  });
});

describe("shiftSheetTime", () => {
  it("乗車の時刻から徒歩の分だけ前へずらす", () => {
    expect(shiftSheetTime("08:45:00", -5)).toBe("8時40分");
  });

  it("降車の時刻から徒歩の分だけ後ろへずらす", () => {
    expect(shiftSheetTime("09:12", 5)).toBe("9時17分");
  });

  it("日をまたぐ時刻を24時間で折り返す", () => {
    expect(shiftSheetTime("00:03", -5)).toBe("23時58分");
    expect(shiftSheetTime("23:58", 5)).toBe("0時3分");
  });

  it("徒歩時間が分からなければ何も返さない", () => {
    expect(shiftSheetTime("08:45", undefined)).toBeUndefined();
  });

  it("時刻が読めなければ何も返さない", () => {
    expect(shiftSheetTime("時刻不明", 5)).toBeUndefined();
  });
});

describe("timeToMinutes", () => {
  it("時刻を分に直す", () => {
    expect(timeToMinutes("08:45:00")).toBe(525);
    expect(timeToMinutes("9:12")).toBe(552);
  });

  it("読めない表記には何も返さない", () => {
    expect(timeToMinutes("時刻不明")).toBeUndefined();
    expect(timeToMinutes(undefined)).toBeUndefined();
  });
});
