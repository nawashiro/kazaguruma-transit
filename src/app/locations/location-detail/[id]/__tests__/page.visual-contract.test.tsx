import React, { isValidElement, type ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import type { LocationDetailResult } from "@/types/access-route-pages";
import type {
  LocationWithArea,
  LocationCategoryWithArea,
  LocationPageDataResult,
} from "@/lib/location/location-page-data";

const mockNotFound = jest.fn(() => {
  throw new Error("unexpected detail notFound() in visual-contract fixture");
});
const mockLoadLocationPageData = jest.fn<
  Promise<LocationPageDataResult>,
  []
>();
const mockResolveLocationDetail = jest.fn<
  LocationDetailResult<LocationWithArea>,
  [string, LocationPageDataResult]
>();

jest.mock("next/navigation", () => ({
  notFound: mockNotFound,
  usePathname: () => `/locations/location-detail/${detailLocation.id}`,
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("@/lib/location/location-page-data", () => ({
  loadLocationPageData: mockLoadLocationPageData,
}));

jest.mock("@/lib/location/location-detail-resolver", () => ({
  resolveLocationDetail: mockResolveLocationDetail,
}));

jest.mock("@/lib/location/location-access", () => ({
  loadLocationAccess: jest.fn().mockResolvedValue(null),
}));

jest.mock("@/lib/location/nearby-toilets", () => ({
  resolveNearbyToilets: jest.fn().mockResolvedValue([]),
}));

type LocationDetailPage = (props: {
  params: Promise<{ id: string }>;
}) => ReactNode | Promise<ReactNode>;

const detailCategory: LocationCategoryWithArea = {
  category: "公共施設",
  categoryId: "1302",
  locations: [],
};

const detailLocation: LocationWithArea = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000041",
  name: "視覚契約の詳細施設",
  lat: 35.694,
  lng: 139.768,
  area: "神田",
  relatedPages: [],
  osmElement: { type: "node", id: 41 },
  wheelchair: "yes",
  osmEditUrl: "https://www.openstreetmap.org/edit?node=41",
};

const DERIVED_AREA_WITH_PREFIX = "東京都千代田区神田和泉町";
const NORMALIZED_DERIVED_AREA = "神田和泉町";
const PREFIX_FREE_AREA = "千代田区神田和泉町";
const FULL_LOCATION_ADDRESS = "東京都千代田区神田和泉町1-2-3";

// Region fixtures enter through the public page-data boundary; this suite
// intentionally does not mock or invoke source acquisition.
const derivedAreaLocation: LocationWithArea = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000042",
  name: FULL_LOCATION_ADDRESS,
  lat: 35.694,
  lng: 139.768,
  area: DERIVED_AREA_WITH_PREFIX,
  relatedPages: [],
  osmElement: { type: "node", id: 42 },
  wheelchair: "yes",
  osmEditUrl: "https://www.openstreetmap.org/edit?node=42",
};

const prefixFreeAreaLocation: LocationWithArea = {
  ...derivedAreaLocation,
  id: "urn:uuid:00000000-0000-4000-8000-000000000043",
  name: "接頭辞なし地域の視覚契約施設",
  area: PREFIX_FREE_AREA,
};

const unknownAreaLocation = {
  ...derivedAreaLocation,
  id: "urn:uuid:00000000-0000-4000-8000-000000000044",
  name: "地域不明時の視覚契約施設",
  lat: 35.8,
  lng: 139.9,
  area: null,
} as unknown as LocationWithArea;

function successfulDataFor(location: LocationWithArea): LocationPageDataResult {
  return {
    status: "success",
    categories: [
      {
        ...detailCategory,
        locations: [location],
      },
    ],
  };
}

function successfulData(): LocationPageDataResult {
  return successfulDataFor(detailLocation);
}

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function elementsByBaseText(
  root: ParentNode,
  matcher: (text: string) => boolean,
): HTMLElement[] {
  const matches = Array.from(root.querySelectorAll<HTMLElement>("*")).filter(
    (element) => matcher(baseText(element)),
  );
  return matches.filter(
    (element) =>
      !matches.some((other) => other !== element && element.contains(other)),
  );
}

function findDefinitionTerm(label: string): HTMLElement | null {
  return (
    Array.from(document.querySelectorAll<HTMLElement>("dt")).find(
      (term) => baseText(term) === label,
    ) ?? null
  );
}

function getHoursStatusBadge(): HTMLElement {
  const badge = Array.from(
    document.querySelectorAll<HTMLElement>(".badge"),
  ).find((candidate) =>
    /^(営業中|営業時間外|24時間営業)$/u.test(baseText(candidate)),
  );
  if (badge === undefined) {
    throw new Error("expected the hours status badge");
  }
  return badge;
}

function getDetailPage(): LocationDetailPage {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- load the route after Jest mocks initialize
  const pageModule = require("../page") as { default?: unknown };
  if (typeof pageModule.default !== "function") {
    throw new Error("detail page visual-contract fixture could not load the page");
  }
  return pageModule.default as LocationDetailPage;
}

async function renderDetailRoute(): Promise<HTMLElement> {
  const page = getDetailPage();
  const element = await page({
    params: Promise.resolve({ id: detailLocation.id }),
  });
  if (!isValidElement(element)) {
    throw new Error("detail page visual-contract fixture did not render an element");
  }

  // The common locations layout is the public boundary that must not expose
  // category navigation on the nested detail route.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- load the route layout after Jest mocks initialize
  const layoutModule = require("../../../layout") as { default?: unknown };
  if (typeof layoutModule.default !== "function") {
    throw new Error("locations layout visual-contract fixture could not load the layout");
  }

  const layout = layoutModule.default as (props: {
    children: ReactNode;
  }) => ReactNode | Promise<ReactNode>;
  const composed = await layout({ children: element });
  const { container } = render(<main>{composed}</main>);
  return container;
}

async function renderDetailPageFor(location: LocationWithArea): Promise<HTMLElement> {
  const data = successfulDataFor(location);
  mockLoadLocationPageData.mockResolvedValueOnce(data);
  mockResolveLocationDetail.mockReturnValueOnce({
    status: "success",
    location,
  });

  const page = getDetailPage();
  const element = await page({
    params: Promise.resolve({ id: location.id }),
  });
  if (!isValidElement(element)) {
    throw new Error("detail page visual-contract fixture did not render an element");
  }

  const { container } = render(<main>{element}</main>);
  return container;
}

function getRegionDefinition(): HTMLElement {
  const regionTerm = findDefinitionTerm("地域");
  if (regionTerm === null) {
    throw new Error("expected the region term");
  }
  const regionDefinition = regionTerm.nextElementSibling;
  if (!(regionDefinition instanceof HTMLElement) || regionDefinition.tagName !== "DD") {
    throw new Error("expected the region term to be followed by a definition");
  }

  return regionDefinition;
}

beforeEach(() => {
  mockNotFound.mockClear();
  mockLoadLocationPageData.mockReset();
  mockResolveLocationDetail.mockReset();

  const data = successfulData();
  mockLoadLocationPageData.mockResolvedValue(data);
  mockResolveLocationDetail.mockReturnValue({
    status: "success",
    location: detailLocation,
  });
});

describe("location detail visual contract", () => {
  it("omits the shared category navigation while keeping the category return link", async () => {
    const container = await renderDetailRoute();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: detailLocation.name,
      }),
    ).toBeInTheDocument();
    const breadcrumbNav = screen.getByRole("navigation", { name: "パンくずリスト" });
    expect(
      Array.from(breadcrumbNav.querySelectorAll("a")).find(
        (candidate) => baseText(candidate).includes(detailCategory.category),
      ),
    ).toHaveAttribute(
      "href",
      `/locations/${encodeURIComponent(detailCategory.categoryId)}`,
    );

    const wheelchairSection = screen
      .getByRole("heading", { name: "車いす情報" })
      .closest("section");
    expect(wheelchairSection?.parentElement).toHaveClass("space-y-8");
    expect(
      screen.queryByRole("navigation", { name: "場所カテゴリ" }),
    ).not.toBeInTheDocument();
    expect(container.querySelector('nav[aria-label="場所カテゴリ"]')).toBeNull();
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(container.querySelector('[role="tab"]')).toBeNull();
    expect(mockNotFound).not.toHaveBeenCalled();
  });
});

describe("location detail region display visual contract", () => {
  it("normalizes only the coordinate-derived prefix while preserving the full address", async () => {
    await renderDetailPageFor(derivedAreaLocation);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: FULL_LOCATION_ADDRESS,
      }),
    ).toBeInTheDocument();
    expect(baseText(getRegionDefinition())).toBe(NORMALIZED_DERIVED_AREA);
    expect(
      elementsByBaseText(
        document.body,
        (text) => text === DERIVED_AREA_WITH_PREFIX,
      ),
    ).toHaveLength(0);
    expect(screen.getByRole("link", { name: "ここへ行く" })).toHaveAttribute(
      "href",
      `/?destination_0f05_id=${encodeURIComponent(derivedAreaLocation.id)}`,
    );
  });

  it("preserves a coordinate-derived region that has no configured prefix", async () => {
    await renderDetailPageFor(prefixFreeAreaLocation);

    expect(baseText(getRegionDefinition())).toBe(PREFIX_FREE_AREA);
    expect(
      elementsByBaseText(
        document.body,
        (text) => text === DERIVED_AREA_WITH_PREFIX,
      ),
    ).toHaveLength(0);
  });

  it("keeps the existing omitted-region behavior when coordinates do not resolve", async () => {
    await renderDetailPageFor(unknownAreaLocation);

    expect(findDefinitionTerm("地域")).toBeNull();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: unknownAreaLocation.name,
      }),
    ).toBeInTheDocument();
  });
});

describe("location detail facts visual contract", () => {
  const factsVisualLocation = {
    ...detailLocation,
    id: "urn:uuid:00000000-0000-4000-8000-000000000071",
    phone: { display: "03-3264-2111", tel: "tel:0332642111" },
    websiteUri: "https://www.city.chiyoda.lg.jp/",
    wikipediaUri: "https://ja.wikipedia.org/wiki/%E5%8D%83%E4%BB%A3%E7%94%B0",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=71",
    osmElement: { type: "node", id: 71 } as const,
  };

  it("keeps facts links at 44px, 16px text, safe rel and visible focus", async () => {
    await renderDetailPageFor(factsVisualLocation as any);

    const editLink = screen.getByRole("link", { name: /編集する.*OpenStreetMap/ });
    expect(editLink).toHaveClass("min-h-[44px]");
    expect(editLink).toHaveClass("text-base");
    expect(editLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(editLink).toHaveAttribute("target", "_blank");
    expect(editLink.className).toMatch(/focus-visible:/);

    const basicHeading = screen.getByRole("heading", { level: 2, name: "基本情報" });
    expect(basicHeading).toHaveClass("text-xl");
    const telLink = screen.getByRole("link", { name: /03-3264-2111/ });
    expect(telLink).toHaveClass("min-h-[44px]");
    expect(telLink).toHaveClass("text-base");
    const websiteLink = screen.getByRole("link", { name: /ウェブサイトを開く/ });
    expect(websiteLink).toHaveClass("min-h-[44px]");
    expect(websiteLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(websiteLink.className).toMatch(/focus-visible:/);
  });

  it("centers each basic info row and keeps dt and dd at the same text size", async () => {
    await renderDetailPageFor(factsVisualLocation as any);

    const basicHeading = screen.getByRole("heading", { level: 2, name: "基本情報" });
    const list = basicHeading.parentElement?.querySelector("dl");
    if (!(list instanceof HTMLElement)) {
      throw new Error("expected the basic info heading to own a definition list");
    }
    const rows = Array.from(list.querySelectorAll<HTMLElement>(".list-row"));
    expect(rows).toHaveLength(3);

    for (const row of rows) {
      expect(row).toHaveClass("items-center");
      const term = row.querySelector("dt");
      const definition = row.querySelector("dd");
      expect(term).toHaveClass("text-base");
      expect(definition).toHaveClass("text-base");
    }
  });
});

describe("location detail source visual contract", () => {
  const providerVisualLocation = {
    ...detailLocation,
    id: "urn:uuid:00000000-0000-4000-8000-000000000091",
    phone: { display: "03-3264-2111", tel: "tel:0332642111" },
    imageUri: "https://example.test/provider-location.jpg",
    imageCreator: "さくら",
    imageLicense: "https://creativecommons.org/licenses/by-sa/4.0/",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=91",
    osmElement: { type: "node", id: 91 } as const,
  };

  it("shows the source in basic information after the edit link", async () => {
    await renderDetailPageFor(providerVisualLocation as any);

    const heading = screen.getByRole("heading", { level: 2, name: "基本情報" });
    const section = heading.closest("section");
    if (!(section instanceof HTMLElement)) {
      throw new Error("expected the basic info heading inside a section");
    }

    const source = within(section)
      .getByRole("link", { name: /OpenStreetMap contributors/ })
      .closest("p");
    if (!(source instanceof HTMLElement)) {
      throw new Error("expected the source line in basic information");
    }
    expect(source).toHaveTextContent(/© OpenStreetMap contributors.*ODbL-1\.0/);
    expect(source.querySelector("ruby")).toBeNull();

    const editLink = within(section).getByRole("link", {
      name: /編集する.*OpenStreetMap/,
    });
    expect(editLink.closest("p")).not.toHaveClass("justify-end");
    expect(
      editLink.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "提供" })).not.toBeInTheDocument();
    expect(section).not.toHaveTextContent("座標・電話");
  });
});

describe("location detail action button visuals", () => {
  it("renders the edit and WheelMap links as secondary buttons with the shared shape", async () => {
    await renderDetailPageFor(detailLocation as any);

    const destination = screen.getByRole("link", { name: "ここへ行く" });
    expect(destination).toHaveClass("rounded-full", "dark:rounded-sm");
    expect(destination.querySelector("ruby")).not.toBeNull();

    const editLink = screen.getByRole("link", { name: /編集する.*OpenStreetMap/ });
    expect(editLink).toHaveClass(
      "btn",
      "btn-secondary",
      "rounded-full",
      "dark:rounded-sm",
      "min-h-[44px]",
      "text-base",
    );
    expect(editLink).not.toHaveClass("btn-outline");
    expect(editLink.querySelector("ruby")).not.toBeNull();

    const barrierLink = screen.getByRole("link", {
      name: /編集する.*WheelMapを開きます/,
    });
    expect(barrierLink).toHaveClass(
      "btn",
      "btn-secondary",
      "rounded-full",
      "dark:rounded-sm",
      "min-h-[44px]",
      "text-base",
    );
    expect(barrierLink).not.toHaveClass("btn-outline");
    expect(barrierLink.querySelector("ruby")).not.toBeNull();
    expect(editLink).not.toHaveClass("py-2");
    expect(barrierLink).not.toHaveClass("py-2");
    expect(editLink).toHaveClass("h-auto", "min-h-[44px]");
    expect(barrierLink).toHaveClass("h-auto", "min-h-[44px]");
  });
});

describe("location detail hours visual contract", () => {
  const hoursVisualLocation = {
    ...detailLocation,
    id: "urn:uuid:00000000-0000-4000-8000-000000000081",
    openingHours: "Tu-Su 10:00-17:30",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=81",
    osmElement: { type: "node", id: 81 } as const,
  };

  it("shows the hours state as a semantic badge", async () => {
    await renderDetailPageFor(hoursVisualLocation as any);

    const badge = getHoursStatusBadge();
    expect(baseText(badge)).toMatch(/^(営業中|営業時間外)$/u);
    expect(badge).toHaveClass("badge-lg", "text-xl", "font-bold");
    expect(badge.className).toMatch(/badge-(success|error)/);
    expect(badge).not.toHaveClass("badge-outline");
    expect(badge.querySelector("ruby")).not.toBeNull();
  });

  it("keeps hours status text, readable large text and time elements without color-only meaning", async () => {
    const container = await renderDetailPageFor(hoursVisualLocation as any);

    const basicInfo = screen
      .getByRole("heading", { level: 2, name: "基本情報" })
      .closest("section");
    if (!(basicInfo instanceof HTMLElement)) {
      throw new Error("expected the basic info section");
    }
    expect(
      screen.queryByRole("heading", { level: 2, name: "営業時間" }),
    ).not.toBeInTheDocument();

    const badge = getHoursStatusBadge();
    expect(badge).toHaveClass("badge-lg", "text-xl", "font-bold");
    expect(badge.querySelector("ruby")).not.toBeNull();
    const statusRow =
      findDefinitionTerm("営業状態")?.closest(".list-row") ?? null;
    const hoursRow = findDefinitionTerm("営業時間")?.closest(".list-row") ?? null;
    expect(statusRow).toHaveClass("items-start");
    expect(hoursRow).toHaveClass("items-start");
    expect(baseText(statusRow)).toContain(
      "目安なので、正確な時間は施設に問い合わせてください。",
    );
    expect(baseText(hoursRow)).toContain(
      "目安なので、正確な時間は施設に問い合わせてください。",
    );
    const today = screen.getByText("今日", { selector: "time" });
    expect(today).toHaveAttribute("dateTime");
    expect(today.closest("ruby")).toBeNull();
    expect(hoursRow?.querySelector("dl")?.closest("ruby")).toBeNull();

    const times = container.querySelectorAll("time");
    expect(times.length).toBeGreaterThanOrEqual(7);
    times.forEach((time) => {
      expect(time).toHaveAttribute("dateTime");
    });
  });

  it("labels today's row in the Sunday-to-Saturday week", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-11-18T08:21:00Z"));
    try {
      await renderDetailPageFor(hoursVisualLocation as any);

      const hoursRow = findDefinitionTerm("営業時間")?.closest(".list-row") ?? null;
      const week = hoursRow?.querySelector("dl") ?? null;
      const rows = week === null ? [] : Array.from(week.children);
      const dayLabels = rows.map((row) => row.querySelector("dt time"));
      expect(dayLabels.map((time) => time?.textContent)).toEqual([
        "11/15(日)",
        "11/16(月)",
        "11/17(火)",
        "今日",
        "11/19(木)",
        "11/20(金)",
        "11/21(土)",
      ]);
      expect(dayLabels[3]).toHaveAttribute("dateTime", "2026-11-18");
      expect(dayLabels[3]).toHaveClass(
        "badge",
        "badge-primary",
        "badge-lg",
        "text-base",
        "whitespace-nowrap",
      );
      expect(dayLabels[3]).not.toHaveClass("badge-outline");
      expect(dayLabels[3]?.className).not.toMatch(
        /badge-(success|warning|error|neutral)/,
      );
      expect(dayLabels[3]?.closest("ruby")).toBeNull();
      for (const label of dayLabels.filter((_, index) => index !== 3)) {
        expect(label).not.toHaveClass("badge");
      }
      expect(week?.querySelector('time[dateTime="2026-11-22"]')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("location detail nearby toilets", () => {
  it("近くのトイレの見出しと編集リンクを既存の表示契約に揃える", async () => {
    const { resolveNearbyToilets } = jest.requireMock(
      "@/lib/location/nearby-toilets",
    ) as { resolveNearbyToilets: jest.Mock };
    resolveNearbyToilets.mockResolvedValue([
      {
        element: { type: "node", id: 300 },
        lat: 35.694,
        lng: 139.768,
        name: "公衆トイレA",
        distanceMeters: 120,
        wheelchair: "yes",
        accessCustomers: false,
        fee: false,
        hasSteps: false,
        hasSteepSlope: false,
      },
    ]);

    await renderDetailRoute();

    const heading = screen.getByRole("heading", { level: 2, name: "近くのトイレ" });
    expect(heading).toHaveClass("text-xl");
    expect(heading).toHaveClass("font-bold");
    const list = screen.getByRole("list", { name: "近くのトイレ" });
    expect(list).toHaveClass("text-base");
    const editLink = within(list).getByRole("link", {
      name: /車いす情報を編集する（WheelMapを開きます）/,
    });
    expect(editLink).toHaveClass("link", "text-base");
    expect(editLink).not.toHaveClass("btn", "min-h-[44px]");
    expect(editLink).toHaveAttribute("target", "_blank");
    expect(
      within(list).getByRole("link", { name: /Googleマップ/ }),
    ).toHaveClass("link", "text-base");
    resolveNearbyToilets.mockResolvedValue([]);
  });
});
