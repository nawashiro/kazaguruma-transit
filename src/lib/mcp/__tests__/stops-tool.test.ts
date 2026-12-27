jest.mock("server-only", () => ({}), { virtual: true });

import {
  runGetTimetable,
  runListBusRoutes,
  runSearchStops,
} from "../tools/stops";
import { TransitService } from "@/lib/transit/transit-service";

jest.mock("@/lib/transit/transit-service", () => ({
  TransitService: { getInstance: jest.fn() },
}));

const process = jest.fn();
const getAllRoutesWithStops = jest.fn();

describe("停留所と時刻表のツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(TransitService.getInstance).mockReturnValue({
      process,
      getAllRoutesWithStops,
    } as unknown as TransitService);
  });

  it("路線ごとに停留所名の一覧を返し、URLを含めない", async () => {
    getAllRoutesWithStops.mockResolvedValue([
      { route: "麹町ルート", stops: ["神田駅", "区役所前"] },
    ]);

    const output = await runListBusRoutes();

    expect(output).toEqual({
      routes: [{ route: "麹町ルート", stops: ["神田駅", "区役所前"] }],
    });
    expect(Object.keys(output)).not.toContain("url");
  });

  it("名前で停留所を検索する", async () => {
    process.mockResolvedValue({
      success: true,
      data: { stops: [{ id: "STP_1", name: "神田駅", lat: 35.69, lng: 139.77 }] },
    });

    const output = await runSearchStops({ name: "神田" });

    expect(process).toHaveBeenCalledWith({ type: "stop", name: "神田" });
    expect(output).toEqual({
      stops: [{ id: "STP_1", name: "神田駅", lat: 35.69, lng: 139.77, distanceKm: undefined }],
    });
    expect(Object.keys(output)).not.toContain("url");
  });

  it("座標と半径で周辺の停留所を距離付きで探す", async () => {
    process.mockResolvedValue({
      success: true,
      data: {
        stops: [
          { id: "STP_1", name: "神田駅", lat: 35.69, lng: 139.77, distance: 0.12 },
        ],
      },
    });

    const output = await runSearchStops({
      near: { lat: 35.69, lng: 139.77 },
      radiusKm: 0.5,
    });

    expect(process).toHaveBeenCalledWith({
      type: "stop",
      location: { lat: 35.69, lng: 139.77 },
      radius: 0.5,
    });
    expect(output.stops).toEqual([
      { id: "STP_1", name: "神田駅", lat: 35.69, lng: 139.77, distanceKm: 0.12 },
    ]);
  });

  it("半径を省くと既定の1kmで探す", async () => {
    process.mockResolvedValue({ success: true, data: { stops: [] } });

    await runSearchStops({ near: { lat: 35.69, lng: 139.77 } });

    expect(process).toHaveBeenCalledWith({
      type: "stop",
      location: { lat: 35.69, lng: 139.77 },
      radius: 1,
    });
  });

  it("名前も座標もなければエラーにする", async () => {
    await expect(runSearchStops({})).rejects.toThrow(/検索条件/u);
    expect(process).not.toHaveBeenCalled();
  });

  it("時刻表を指定日の運行日で取得し、日本時間の壁時計文字列とオフセット付き日時を同じ瞬間として扱う", async () => {
    process.mockResolvedValue({
      success: true,
      data: {
        timetable: [
          {
            departureTime: "08:30:00",
            arrivalTime: "08:45:00",
            routeId: "R1",
            routeName: "麹町ルート",
            routeShortName: "麹町",
            routeLongName: "麹町ルート",
            routeColor: "#111111",
            routeTextColor: "#ffffff",
            headsign: "区役所前",
            directionId: 0,
          },
        ],
      },
    });

    const wall = await runGetTimetable({
      stopId: "STP_1",
      time: "2026-07-18T09:30",
    });
    process.mockClear();
    await runGetTimetable({
      stopId: "STP_1",
      time: "2026-07-18T00:30:00Z",
    });

    const expected = {
      type: "timetable",
      stopId: "STP_1",
      time: "2026-07-18T09:30",
    };
    expect(process).toHaveBeenCalledWith(expected);
    expect(wall).toEqual({
      stopId: "STP_1",
      date: "2026-07-18",
      timeZone: "Asia/Tokyo",
      timetable: [
        {
          departureTime: "08:30:00",
          arrivalTime: "08:45:00",
          routeId: "R1",
          routeName: "麹町ルート",
          routeShortName: "麹町",
          routeLongName: "麹町ルート",
          headsign: "区役所前",
          directionId: 0,
        },
      ],
    });
    expect(Object.keys(wall)).not.toContain("url");
  });

  it("時刻表の検索失敗はエラーにする", async () => {
    process.mockResolvedValue({ success: false, error: "時刻表取得に失敗しました" });

    await expect(runGetTimetable({ stopId: "STP_1" })).rejects.toThrow(
      /時刻表取得/u,
    );
  });

  it("停留所IDが空ならエラーにする", async () => {
    await expect(runGetTimetable({ stopId: "  " })).rejects.toThrow(/停留所/u);
    expect(process).not.toHaveBeenCalled();
  });
});
