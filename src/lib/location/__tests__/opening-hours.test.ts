import { execFileSync } from "node:child_process";
import path from "node:path";
import { evaluateOpeningHours } from "../opening-hours";

function mondayNoonUtc(): Date {
  return new Date(Date.UTC(2026, 10, 16, 3, 0, 0));
}

function mondayEveningUtc(): Date {
  return new Date(Date.UTC(2026, 10, 16, 12, 0, 0));
}

function tuesdayNoonUtc(): Date {
  return new Date(Date.UTC(2026, 10, 17, 3, 0, 0));
}

describe("evaluateOpeningHours", () => {
  it("reports open and closed for Tu-Su 10:00-17:30", () => {
    const open = evaluateOpeningHours("Tu-Su 10:00-17:30", tuesdayNoonUtc());
    expect(open.state).toBe("open");
    const closed = evaluateOpeningHours("Tu-Su 10:00-17:30", mondayEveningUtc());
    expect(closed.state).toBe("closed");
  });

  it("treats PH off as closed on a Japanese holiday", () => {
    const holidayNoonUtc = new Date(Date.UTC(2026, 10, 3, 3, 0, 0));
    const result = evaluateOpeningHours("Mo-Fr 09:00-17:00; PH off", holidayNoonUtc);
    expect(result.state).toBe("closed");
  });

  it("shows the holiday warning only on a Japanese holiday without PH/SH", () => {
    const holidayNoonUtc = new Date(Date.UTC(2026, 10, 23, 3, 0, 0));
    const normalNoonUtc = new Date(Date.UTC(2026, 10, 18, 3, 0, 0));

    expect(
      evaluateOpeningHours("Mo-Fr 09:00-17:00", holidayNoonUtc)
        .showHolidayWarning,
    ).toBe(true);
    expect(
      evaluateOpeningHours("Mo-Fr 09:00-17:00", normalNoonUtc)
        .showHolidayWarning,
    ).toBe(false);
    expect(
      evaluateOpeningHours("Mo-Fr 09:00-17:00; PH off", holidayNoonUtc)
        .showHolidayWarning,
    ).toBe(false);
    expect(
      evaluateOpeningHours("not a rule", holidayNoonUtc).showHolidayWarning,
    ).toBe(false);
  });

  it("treats Sa[1] off as closed on the first Saturday", () => {
    const firstSatNoonUtc = new Date(Date.UTC(2026, 10, 7, 3, 0, 0));
    const result = evaluateOpeningHours("Mo-Sa 09:00-17:00; Sa[1] off", firstSatNoonUtc);
    expect(result.state).toBe("closed");
  });

  it("handles overnight Mo-Su 11:00-08:00", () => {
    const lateNightUtc = new Date(Date.UTC(2026, 10, 16, 18, 0, 0));
    const result = evaluateOpeningHours("Mo-Su 11:00-08:00", lateNightUtc);
    expect(result.state).toBe("open");
  });


  it("builds the Sunday-to-Saturday week without moving early openings to another day", () => {
    const now = new Date("2026-11-18T08:21:00Z");
    const result = evaluateOpeningHours("Mo-Fr 08:30-17:00; PH off", now);

    expect(result.state).toBe("closed");
    expect(result.nextChange?.toISOString()).toBe("2026-11-18T23:30:00.000Z");
    expect(result.week).toHaveLength(7);
    expect(result.week?.[0]?.date.toISOString()).toBe("2026-11-14T15:00:00.000Z");
    expect(result.week?.[0]?.closed).toBe(true);
    expect(result.week?.[0]?.isToday).toBe(false);
    expect(result.week?.[1]?.intervals).toEqual([
      {
        start: new Date("2026-11-15T23:30:00.000Z"),
        end: new Date("2026-11-16T08:00:00.000Z"),
        endsAtDayEnd: false,
      },
    ]);
    expect(result.week?.[3]?.date.toISOString()).toBe("2026-11-17T15:00:00.000Z");
    expect(result.week?.[3]?.isToday).toBe(true);
    expect(result.week?.[6]?.date.toISOString()).toBe("2026-11-20T15:00:00.000Z");
    expect(result.week?.[6]?.closed).toBe(true);
    expect(result.week?.[6]?.isToday).toBe(false);
    expect(result.week?.filter((day) => day.isToday)).toHaveLength(1);
  });

  it("marks the first Sunday row as today on Sunday", () => {
    const now = new Date("2026-11-15T03:00:00Z");
    const result = evaluateOpeningHours("Mo-Fr 08:30-17:00; PH off", now);

    expect(result.week?.[0]?.date.toISOString()).toBe("2026-11-14T15:00:00.000Z");
    expect(result.week?.[0]?.isToday).toBe(true);
    expect(result.week?.[6]?.date.toISOString()).toBe("2026-11-20T15:00:00.000Z");
    expect(result.week?.filter((day) => day.isToday)).toHaveLength(1);
  });

  it("marks the last Saturday row as today without adding next Sunday", () => {
    const now = new Date("2026-11-21T03:00:00Z");
    const result = evaluateOpeningHours("Mo-Fr 08:30-17:00; PH off", now);

    expect(result.week?.[0]?.date.toISOString()).toBe("2026-11-14T15:00:00.000Z");
    expect(result.week?.[6]?.date.toISOString()).toBe("2026-11-20T15:00:00.000Z");
    expect(result.week?.[6]?.isToday).toBe(true);
    expect(
      result.week?.some(
        (day) => day.date.getTime() >= new Date("2026-11-21T15:00:00.000Z").getTime(),
      ),
    ).toBe(false);
    expect(result.week?.filter((day) => day.isToday)).toHaveLength(1);
  });

  it("splits an overnight interval at the Japanese date boundary", () => {
    const now = new Date("2026-11-18T08:21:00Z");
    const result = evaluateOpeningHours("Mo-Su 11:00-08:00", now);

    expect(result.week?.[3]?.intervals).toEqual([
      {
        start: new Date("2026-11-17T15:00:00.000Z"),
        end: new Date("2026-11-17T23:00:00.000Z"),
        endsAtDayEnd: false,
      },
      {
        start: new Date("2026-11-18T02:00:00.000Z"),
        end: new Date("2026-11-18T15:00:00.000Z"),
        endsAtDayEnd: true,
      },
    ]);
  });

  it("builds seven all-day rows from Sunday to Saturday for 24/7", () => {
    const now = new Date("2026-11-18T08:21:00Z");
    const result = evaluateOpeningHours("24/7", now);

    expect(result.state).toBe("all-day");
    expect(result.week).toHaveLength(7);
    expect(result.week?.[0]?.intervals).toEqual([
      {
        start: new Date("2026-11-14T15:00:00.000Z"),
        end: new Date("2026-11-15T15:00:00.000Z"),
        endsAtDayEnd: true,
      },
    ]);
    expect(result.week?.[0]?.isToday).toBe(false);
    expect(result.week?.[3]?.isToday).toBe(true);
    expect(result.week?.[6]?.date.toISOString()).toBe("2026-11-20T15:00:00.000Z");
  });

  it("builds the same week when the process timezone is UTC or Asia/Tokyo", () => {
    const script = `
      import { evaluateOpeningHours } from "./src/lib/location/opening-hours.ts";
      const week = evaluateOpeningHours(
        "Mo-Fr 08:30-17:00; PH off",
        new Date("2026-11-18T08:21:00Z"),
      ).week;
      console.log(JSON.stringify(week?.map((day) => ({
        date: day.date.toISOString(),
        isToday: day.isToday,
        closed: day.closed,
        intervals: day.intervals.map((interval) => ({
          start: interval.start.toISOString(),
          end: interval.end.toISOString(),
          endsAtDayEnd: interval.endsAtDayEnd,
        })),
      }))));
    `;
    const run = (tz: string) => {
      const output = execFileSync(
        path.resolve(process.cwd(), "node_modules/.bin/tsx"),
        ["-e", script],
        {
          cwd: process.cwd(),
          env: { ...process.env, TZ: tz },
          encoding: "utf8",
        },
      );
      return JSON.parse(output);
    };

    const utc = run("UTC");
    const tokyo = run("Asia/Tokyo");

    expect(tokyo).toEqual(utc);
    expect(utc[0]?.date).toBe("2026-11-14T15:00:00.000Z");
  });

  it("reports 24/7 as all-day", () => {
    const result = evaluateOpeningHours("24/7", mondayNoonUtc());
    expect(result.state).toBe("all-day");
  });

  it("returns raw rule when unparsable", () => {
    const result = evaluateOpeningHours("not a rule", mondayNoonUtc());
    expect(result.state).toBe("unknown");
    expect(result.raw).toBe("not a rule");
  });
});
