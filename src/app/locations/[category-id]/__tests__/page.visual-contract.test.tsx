import React from "react";
import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import type {
  LocationWithArea,
  LocationCategoryWithArea,
  LocationPageDataResult,
} from "@/lib/location/location-page-data";

type CategoryPageProps = {
  params: Promise<{ "category-id": string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type CategoryPage = (
  props: CategoryPageProps,
) => React.ReactNode | Promise<React.ReactNode>;

const PAGE_TITLE = "場所をさがす";
const PAGE_DESCRIPTION = "位置とカテゴリから千代田区のスポットをさがす";
const CARD_TITLES = ["カテゴリを選択", "並べ替え", "データ提供元"] as const;
const AUXILIARY_CAROUSEL_TITLES = [
  "悩みがあるけど、どうしたらいい？",
  "今夜、安心して泊まれる場所がない",
  "イベントを知る",
] as const;

const mockNotFound = jest.fn(() => {
  throw new Error("unexpected category notFound() in visual-contract fixture");
});
const mockUsePathname = jest.fn(() => "/locations/1302");
const mockUseSearchParams = jest.fn(() => new URLSearchParams());
const mockUseRouter = jest.fn(() => ({ replace: jest.fn() }));
const mockLoadLocationPageData = jest.fn<
  Promise<LocationPageDataResult>,
  []
>();

jest.mock("next/navigation", () => ({
  notFound: mockNotFound,
  usePathname: () => mockUsePathname(),
  useRouter: () => mockUseRouter(),
  useSearchParams: () => mockUseSearchParams(),
}));

jest.mock("@/lib/location/location-page-data", () => {
  const actual = jest.requireActual("@/lib/location/location-page-data");
  return {
    ...actual,
    loadLocationPageData: mockLoadLocationPageData,
  };
});

const derivedImage = {
  width: 1280,
  height: 853,
  variants: [
    {
      width: 480,
      path: "/generated/location-images/0123456789abcdef-480.webp",
    },
    {
      width: 960,
      path: "/generated/location-images/fedcba9876543210-960.webp",
    },
    {
      width: 1280,
      path: "/generated/location-images/89abcdef01234567-1280.webp",
    },
  ],
};

const fixtureLocation: LocationWithArea = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000051",
  name: "視覚契約テストの場所",
  lat: 35.681,
  lng: 139.761,
  area: "東京都千代田区神田和泉町",
  relatedPages: [],
  osmElement: { type: "node", id: 51 },
  wheelchair: "yes",
  osmEditUrl: "https://www.openstreetmap.org/edit?node=51",
  imageUri: "https://example.test/visual-contract-location.jpg",
  imageCreator: "さくら",
  imageLicense: "https://creativecommons.org/licenses/by-sa/4.0/",
  image: derivedImage,
};

const fixtureCategory: LocationCategoryWithArea = {
  category: "視覚契約カテゴリ",
  categoryId: "1302",
  locations: [fixtureLocation],
};

const LONG_LOCATION_NAME =
  "千代田区立神田和泉町多目的交流文化観光案内施設";
const LONG_AREA_SOURCE_NAME = "東京都千代田区神田和泉町";
const LONG_AREA_NAME = "神田和泉町";
const OTHER_AREA_NAME = "その他";
const DATA_PROVIDER_SOURCE_HREF =
  "https://github.com/nawashiro/chiyoda_city_main_facilities";
const DATA_PROVIDER_WHEELMAP_HREF = "https://wheelmap.org";
const DATA_PROVIDER_OSM_HREF = "https://openstreetmap.org";
const DATA_PROVIDER_FORM_HREF =
  "https://docs.google.com/forms/d/e/1FAIpQLSeZ1eufe_2aZkRWQwr-RuCceUYUMJ7WmSfUr1ZsX5QTDRqFKQ/viewform?usp=header";

const townVisualLocations: LocationWithArea[] = [
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000052",
    name: LONG_LOCATION_NAME,
    lat: 35.681,
    lng: 139.761,
    area: LONG_AREA_SOURCE_NAME,
    imageUri: "https://example.test/visual-long-location.jpg",
    imageCreator: "さくら",
    imageLicense: "https://creativecommons.org/licenses/by-sa/4.0/",
    image: derivedImage,
    relatedPages: [],
    osmElement: { type: "node", id: 52 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=52",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000053",
    name: "神田の視覚契約施設",
    lat: 35.682,
    lng: 139.762,
    area: "神田",
    relatedPages: [],
    osmElement: { type: "node", id: 53 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=53",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000054",
    name: "九段南の視覚契約施設",
    lat: 35.683,
    lng: 139.763,
    area: "九段南",
    relatedPages: [],
    osmElement: { type: "node", id: 54 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=54",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000055",
    name: "その他の視覚契約施設",
    lat: 35.684,
    lng: 139.764,
    area: OTHER_AREA_NAME,
    relatedPages: [],
    osmElement: { type: "node", id: 55 },
    wheelchair: null,
    osmEditUrl: "https://www.openstreetmap.org/edit?node=55",
  },
];

const townVisualCategory: LocationCategoryWithArea = {
  category: "視覚契約カテゴリ",
  categoryId: "1302",
  locations: townVisualLocations,
};

const distanceVisualLocations: LocationWithArea[] = [
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000056",
    name: "距離帯0キロの施設",
    lat: 35.6815,
    lng: 139.7615,
    area: LONG_AREA_SOURCE_NAME,
    relatedPages: [],
    osmElement: { type: "node", id: 56 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=56",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000057",
    name: "距離帯1キロの施設",
    lat: 35.69,
    lng: 139.761,
    area: "神田",
    relatedPages: [],
    osmElement: { type: "node", id: 57 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=57",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000058",
    name: "距離帯1キロ同距離先の施設",
    lat: 35.69,
    lng: 139.761,
    area: "神田",
    relatedPages: [],
    osmElement: { type: "node", id: 58 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=58",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000059",
    name: "距離帯1キロ同距離後の施設",
    lat: 35.69,
    lng: 139.761,
    area: "神田",
    relatedPages: [],
    osmElement: { type: "node", id: 59 },
    wheelchair: "yes",
    osmEditUrl: "https://www.openstreetmap.org/edit?node=59",
  },
  {
    id: "urn:uuid:00000000-0000-4000-8000-000000000060",
    name: "距離帯3キロの施設",
    lat: 35.704,
    lng: 139.761,
    area: OTHER_AREA_NAME,
    relatedPages: [],
    osmElement: { type: "node", id: 60 },
    wheelchair: null,
    osmEditUrl: "https://www.openstreetmap.org/edit?node=60",
  },
];

const distanceVisualCategory: LocationCategoryWithArea = {
  category: "視覚契約カテゴリ",
  categoryId: "1302",
  locations: distanceVisualLocations,
};

const DISTANCE_ORIGIN = "35.681000,139.761000";

function successfulLocationData(): LocationPageDataResult {
  return {
    status: "success",
    categories: [fixtureCategory],
  };
}

function getCategoryPage(): CategoryPage {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- load the route after Jest mocks initialize
  const pageModule = require("../page") as { default?: unknown };
  if (typeof pageModule.default !== "function") {
    throw new Error("category page visual-contract fixture could not load the page");
  }
  return pageModule.default as CategoryPage;
}

type LocationsLayout = (props: {
  children: React.ReactNode;
}) => React.ReactNode | Promise<React.ReactNode>;

function getLocationsLayout(): LocationsLayout {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- compose the public route boundary after Jest mocks initialize
  const layoutModule = require("../../layout") as { default?: unknown };
  if (typeof layoutModule.default !== "function") {
    throw new Error("locations layout visual-contract fixture could not load the layout");
  }
  return layoutModule.default as LocationsLayout;
}

function getCategoryLayout(): LocationsLayout {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- compose the public nested route boundary after Jest mocks initialize
  const layoutModule = require("../layout") as { default?: unknown };
  if (typeof layoutModule.default !== "function") {
    throw new Error(
      "category layout visual-contract fixture could not load the layout",
    );
  }
  return layoutModule.default as LocationsLayout;
}

function configureNavigationFixture(
  category: LocationCategoryWithArea,
  searchParams: Record<string, string | string[] | undefined>,
): void {
  mockUsePathname.mockReturnValue(
    `/locations/${encodeURIComponent(category.categoryId)}`,
  );

  const nextSearchParams = new URLSearchParams();
  if (typeof searchParams.origin === "string") {
    nextSearchParams.set("origin", searchParams.origin);
  }
  mockUseSearchParams.mockReturnValue(nextSearchParams);
}

async function renderCategoryPage(): Promise<void> {
  const page = getCategoryPage();
  render(
    <main>
      {await page({
        params: Promise.resolve({
          "category-id": encodeURIComponent(fixtureCategory.categoryId),
        }),
        searchParams: Promise.resolve({}),
      })}
    </main>,
  );
}

async function renderCategoryPageWith(
  category: LocationCategoryWithArea,
  searchParams: Record<string, string | string[] | undefined> = {},
): Promise<void> {
  mockLoadLocationPageData.mockResolvedValueOnce({
    status: "success",
    categories: [category],
  });

  const page = getCategoryPage();
  render(
    <main>
      {await page({
        params: Promise.resolve({
          "category-id": encodeURIComponent(category.categoryId),
        }),
        searchParams: Promise.resolve(searchParams),
      })}
    </main>,
  );
}

async function renderCategoryRouteWith(
  category: LocationCategoryWithArea,
  searchParams: Record<string, string | string[] | undefined> = {},
): Promise<void> {
  mockLoadLocationPageData.mockResolvedValue({
    status: "success",
    categories: [category],
  });
  configureNavigationFixture(category, searchParams);

  const page = getCategoryPage();
  const pageElement = await page({
    params: Promise.resolve({
      "category-id": encodeURIComponent(category.categoryId),
    }),
    searchParams: Promise.resolve(searchParams),
  });
  const categoryLayout = getCategoryLayout();
  const categoryComposed = await categoryLayout({ children: pageElement });
  const locationsLayout = getLocationsLayout();
  const composed = await locationsLayout({ children: categoryComposed });
  render(<main>{composed}</main>);
}

function getCardRegions(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("section.card"));
}

function expectCardStructure(card: HTMLElement, title: string): HTMLElement {
  expect(card.tagName).toBe("SECTION");
  expect(card).toHaveClass("card");

  const cardBody = card.querySelector<HTMLElement>(":scope > .card-body");
  expect(cardBody).not.toBeNull();
  if (!cardBody) {
    throw new Error(`Card ${title} has no public card-body region`);
  }
  const cardTitle = cardBody.querySelector<HTMLElement>(":scope > .card-title");
  expect(cardTitle).not.toBeNull();
  if (!cardTitle) {
    throw new Error(`Card ${title} has no public card-title region`);
  }
  expect(cardTitle.tagName).toBe("H2");
  expect(cardTitle).toHaveClass("card-title");
  expect(cardTitle).toHaveAccessibleName(title);
  expect(
    within(cardBody).getByRole("heading", { level: 2, name: title }),
  ).toBe(cardTitle);
  expect(cardTitle.closest(".card-body")).toBe(cardBody);

  return cardBody;
}

function getLocationDetailLinks(): HTMLAnchorElement[] {
  return Array.from(
    document.querySelectorAll<HTMLAnchorElement>(
      'a[href^="/locations/location-detail/"]',
    ),
  );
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

function getElementByBaseText(root: ParentNode, expected: string): HTMLElement {
  const [element] = elementsByBaseText(root, (text) => text === expected);
  if (element === undefined) {
    throw new Error(`expected an element with base text: ${expected}`);
  }
  return element;
}

beforeEach(() => {
  mockNotFound.mockClear();
  mockUsePathname.mockReset();
  mockUsePathname.mockReturnValue(
    `/locations/${encodeURIComponent(fixtureCategory.categoryId)}`,
  );
  mockUseSearchParams.mockReset();
  mockUseSearchParams.mockReturnValue(new URLSearchParams());
  mockUseRouter.mockReset();
  mockUseRouter.mockReturnValue({ replace: jest.fn() });
  mockLoadLocationPageData.mockReset();
  mockLoadLocationPageData.mockResolvedValue(successfulLocationData());
});

describe("category page origin/dev visual contract", () => {
  it("exposes the PageHeader as the only H1 with the exact page description", async () => {
    await renderCategoryPage();

    const levelOneHeadings = screen.getAllByRole("heading", { level: 1 });
    expect(levelOneHeadings).toHaveLength(1);
    expect(
      screen.getByRole("heading", { level: 1, name: PAGE_TITLE }),
    ).toBeInTheDocument();

    const header = levelOneHeadings[0]?.closest("header");
    if (!(header instanceof HTMLElement)) {
      throw new Error("expected the page heading inside a header");
    }
    const description = getElementByBaseText(header, PAGE_DESCRIPTION);
    expect(header).toContainElement(description);
  });

  it("renders the required Card structure and public route composition in order", async () => {
    await renderCategoryRouteWith(fixtureCategory);

    const cardRegions = getCardRegions();
    expect(cardRegions).toHaveLength(CARD_TITLES.length);
    CARD_TITLES.forEach((title, index) => {
      expect(
        within(cardRegions[index]).getByRole("heading", {
          level: 2,
          name: title,
        }),
      ).toBeInTheDocument();
    });

    const [categoryCard, nearbyCard, providerCard] = cardRegions;
    if (!categoryCard || !nearbyCard || !providerCard) {
      throw new Error("visual-contract fixture did not render all required Cards");
    }
    expectCardStructure(categoryCard, CARD_TITLES[0]);
    expectCardStructure(nearbyCard, CARD_TITLES[1]);
    expectCardStructure(providerCard, CARD_TITLES[2]);

    const categoryTablist = screen.getByRole("tablist", {
      name: "場所カテゴリ",
    });
    expect(categoryTablist.tagName).toBe("NAV");
    expect(categoryTablist).toHaveClass("tabs", "tabs-box");
    expect(
      within(categoryCard).getByRole("tablist", { name: "場所カテゴリ" }),
    ).toBe(categoryTablist);

    const categoryTabs = within(categoryTablist).getAllByRole("tab");
    expect(categoryTabs).toHaveLength(1);
    expect(
      categoryTabs.every(
        (tab) => tab.tagName === "A" && tab.parentElement === categoryTablist,
      ),
    ).toBe(true);

    const currentTabs = categoryTabs.filter(
      (tab) => tab.getAttribute("aria-selected") === "true",
    );
    expect(currentTabs).toHaveLength(1);
    const currentTab = currentTabs[0];
    expect(currentTab).toBeDefined();
    if (!currentTab) {
      throw new Error("current category tab was not rendered");
    }
    expect(currentTab).toHaveAttribute("aria-selected", "true");
    expect(currentTab).toHaveAttribute("aria-current", "page");

    const categoryPanel = document.getElementById("location-category-panel");
    expect(categoryPanel).not.toBeNull();
    if (!categoryPanel) {
      throw new Error("location category panel was not rendered");
    }
    for (const tab of categoryTabs) {
      expect(tab).toHaveAttribute("aria-controls", categoryPanel.id);
    }
    expect(currentTab).toHaveAttribute("aria-controls", categoryPanel.id);

    const nearbyLinks = within(nearbyCard).getAllByRole("link");
    const nearbyButtons = within(nearbyCard).getAllByRole("button");
    expect(nearbyLinks).toHaveLength(1);
    expect(nearbyLinks[0]).toHaveAccessibleName("町字で並べる");
    expect(nearbyButtons).toHaveLength(1);
    expect(nearbyButtons[0]).toHaveAccessibleName("近い順に並べる");

    const pageHeading = screen.getByRole("heading", {
      level: 1,
      name: PAGE_TITLE,
    });
    expect(
      pageHeading.compareDocumentPosition(categoryCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      categoryCard.compareDocumentPosition(nearbyCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      nearbyCard.compareDocumentPosition(providerCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const locationLinks = getLocationDetailLinks();
    expect(locationLinks).toHaveLength(fixtureCategory.locations.length);
    const firstLocationLink = locationLinks[0];
    expect(firstLocationLink).toBeDefined();
    if (firstLocationLink) {
      expect(
        nearbyCard.compareDocumentPosition(firstLocationLink) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    const lastLocationLink = locationLinks[locationLinks.length - 1];
    expect(lastLocationLink).toBeDefined();
    if (lastLocationLink) {
      expect(
        lastLocationLink.compareDocumentPosition(providerCard) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it("shows the sort card title with 替(か) ruby", async () => {
    await renderCategoryPage();

    const title = screen.getByRole("heading", { level: 2, name: "並べ替え" });
    const rt = Array.from(title.querySelectorAll("ruby"))
      .find((ruby) => baseText(ruby) === "替")
      ?.querySelector("rt");
    expect(rt).toHaveTextContent("か");
  });

  it("applies ruby to the area heading, card title, and area label, but not the card link", async () => {
    await renderCategoryPageWith(townVisualCategory);

    const areaHeading = screen.getByRole("heading", {
      level: 2,
      name: LONG_AREA_NAME,
    });
    expect(areaHeading.querySelector("ruby")).not.toBeNull();

    const card = screen.getByRole("link", {
      name: new RegExp(LONG_LOCATION_NAME),
    });
    expect(card.querySelector(":scope > ruby")).toBeNull();

    const title = within(card).getByRole("heading", {
      level: 3,
      name: LONG_LOCATION_NAME,
    });
    expect(title.querySelector("ruby")).not.toBeNull();

    const areaLabel = getElementByBaseText(card, LONG_AREA_NAME);
    expect(areaLabel.querySelector("ruby")).not.toBeNull();
  });

  it("does not render the auxiliary origin/dev carousel", async () => {
    await renderCategoryPage();

    expect(document.querySelector(".carousel")).toBeNull();
    for (const title of AUXILIARY_CAROUSEL_TITLES) {
      expect(
        screen.queryByRole("heading", { name: title }),
      ).not.toBeInTheDocument();
    }
  });

  it("renders location cards in responsive grids with contained object-cover images", async () => {
    await renderCategoryPageWith(townVisualCategory);

    const areaHeading = screen.getByRole("heading", {
      level: 2,
      name: LONG_AREA_NAME,
    });
    const areaSection = areaHeading.closest("section");
    expect(areaSection).not.toBeNull();

    const grid = areaSection?.querySelector<HTMLElement>(".grid");
    expect(grid).not.toBeNull();
    expect(grid).toHaveClass(
      "grid-cols-1",
      "md:grid-cols-2",
      "lg:grid-cols-2",
      "gap-4",
    );

    const card = screen.getByRole("link", {
      name: new RegExp(LONG_LOCATION_NAME),
    });
    expect(card.tagName).toBe("A");
    expect(card.className).toMatch(/focus-visible:/);
    expect(card).toHaveClass("card", "w-full", "hover:shadow-lg");

    const image = card.querySelector("img");
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute("src", derivedImage.variants[2].path);
    expect(image).toHaveAttribute(
      "srcset",
      derivedImage.variants
        .map((variant) => `${variant.path} ${variant.width}w`)
        .join(", "),
    );
    expect(image).toHaveAttribute(
      "sizes",
      "(min-width: 1024px) 277px, (min-width: 768px) calc((100vw - 48px) / 2), calc(100vw - 32px)",
    );
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");
    expect(image).toHaveAttribute("width", "1280");
    expect(image).toHaveAttribute("height", "853");
    expect(image).toHaveAttribute("alt", "");
    expect(image).not.toHaveAttribute("fetchpriority");
    expect(image?.getAttribute("src")).not.toContain("wikimedia");
    expect(image).toHaveClass("object-cover", "h-48", "w-full");
    expect(image?.className).not.toMatch(/rounded/);
    const figure = image?.closest("figure");
    expect(figure).toHaveClass("relative");
    expect(card.firstElementChild).toBe(figure);
    expect(card.querySelector("a")).toBeNull();
    expect(card).not.toHaveTextContent("写真:");
    expect(
      within(card).queryByRole("link", { name: /CC BY-SA 4\.0/ }),
    ).toBeNull();
  });

  it("keeps photo attribution in the card body as one line without a license link", async () => {
    await renderCategoryPageWith(townVisualCategory);

    const card = screen.getByRole("link", {
      name: new RegExp(LONG_LOCATION_NAME),
    });
    const cardBody = card.querySelector<HTMLElement>(":scope > .card-body");
    expect(cardBody).not.toBeNull();
    if (!cardBody) {
      throw new Error("location card has no card-body");
    }

    const attribution = Array.from(cardBody.querySelectorAll("p")).find(
      (candidate) => baseText(candidate) === "写真 さくら・CC BY-SA 4.0",
    );
    expect(attribution).toBeDefined();
    expect(attribution?.tagName).toBe("P");
    expect(attribution).toHaveClass("text-base");
    expect(cardBody.querySelector("dl")).toBeNull();
    expect(baseText(cardBody)).not.toContain("ライセンス");
    expect(baseText(card)).not.toMatch(/写真:|ライセンス:/);
    expect(card.querySelectorAll("a")).toHaveLength(0);
  });

  it("shows a neutral 情報なし badge for locations without a known state", async () => {
    await renderCategoryPageWith(townVisualCategory);

    const unknownCard = screen.getByRole("link", {
      name: /その他の視覚契約施設/,
    });
    const unknownBadge = getElementByBaseText(
      unknownCard,
      "情報なし",
    ).closest(".badge");
    if (!(unknownBadge instanceof HTMLElement)) {
      throw new Error("expected the unknown state badge");
    }
    expect(unknownBadge).toHaveClass("badge-neutral", "whitespace-nowrap");

    const knownCard = screen.getByRole("link", {
      name: new RegExp(LONG_LOCATION_NAME),
    });
    const knownBadge = getElementByBaseText(
      knownCard,
      "全面",
    ).closest(".badge");
    if (!(knownBadge instanceof HTMLElement)) {
      throw new Error("expected the known state badge");
    }
    expect(knownBadge).toHaveClass("badge-success");

    expect(document.querySelectorAll("a.card .badge")).toHaveLength(4);
  });

  it("keeps long location names, area labels, and body copy untruncated at readable text size", async () => {
    await renderCategoryPageWith(townVisualCategory);

    const card = screen.getByRole("link", {
      name: new RegExp(LONG_LOCATION_NAME),
    });
    const locationHeading = within(card).getByRole("heading", {
      name: LONG_LOCATION_NAME,
    });
    expect(baseText(locationHeading)).toContain(LONG_LOCATION_NAME);
    expect(locationHeading.className).not.toMatch(
      /truncate|line-clamp|text-ellipsis|whitespace-nowrap/,
    );

    const areaLabel = Array.from(
      card.querySelectorAll<HTMLElement>("span.text-base"),
    ).find((element) => baseText(element) === LONG_AREA_NAME);
    expect(areaLabel).toBeDefined();
    if (!areaLabel) {
      throw new Error("expected the area label in the location card");
    }
    expect(areaLabel).toHaveClass("text-base");
    expect(areaLabel.className).not.toMatch(
      /truncate|line-clamp|text-ellipsis|whitespace-nowrap/,
    );
    expect(
      elementsByBaseText(card, (text) => text === LONG_AREA_SOURCE_NAME),
    ).toHaveLength(0);
    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: LONG_AREA_SOURCE_NAME,
      }),
    ).not.toBeInTheDocument();
  });

  it("keeps town-mode locations in separate area sections", async () => {
    await renderCategoryPageWith(townVisualCategory);

    for (const [areaName, locationName] of [
      [LONG_AREA_NAME, LONG_LOCATION_NAME],
      ["神田", "神田の視覚契約施設"],
      ["九段南", "九段南の視覚契約施設"],
      [OTHER_AREA_NAME, "その他の視覚契約施設"],
    ] as const) {
      const areaHeading = screen.getByRole("heading", {
        level: 2,
        name: areaName,
      });
      const areaSection = areaHeading.closest("section");
      expect(areaSection).not.toBeNull();
      const locationLink = within(areaSection as HTMLElement).getByRole("link", {
        name: new RegExp(locationName),
      });
      expect(locationLink).toBeInTheDocument();
      expect(
        getElementByBaseText(locationLink, areaName),
      ).toBeInTheDocument();
    }

    expect(
      screen.queryByRole("heading", {
        level: 2,
        name: LONG_AREA_SOURCE_NAME,
      }),
    ).not.toBeInTheDocument();
  });

  it("renders complete ascending distance-band sections with stable same-distance order", async () => {
    await renderCategoryPageWith(distanceVisualCategory, {
      origin: DISTANCE_ORIGIN,
    });

    const expectedDistanceBands = [
      {
        heading: "0キロ離れています",
        locations: ["距離帯0キロの施設"],
        areas: [LONG_AREA_NAME],
      },
      {
        heading: "1キロ離れています",
        locations: [
          "距離帯1キロの施設",
          "距離帯1キロ同距離先の施設",
          "距離帯1キロ同距離後の施設",
        ],
        areas: ["神田", "神田", "神田"],
      },
      {
        heading: "3キロ離れています",
        locations: ["距離帯3キロの施設"],
        areas: [OTHER_AREA_NAME],
      },
    ] as const;
    const distanceHeadings = screen
      .getAllByRole("heading", { level: 2 })
      .filter((heading) =>
        /^\d+キロ離れています$/u.test(baseText(heading).trim()),
      );

    expect(distanceHeadings.map((heading) => baseText(heading).trim())).toEqual(
      expectedDistanceBands.map(({ heading }) => heading),
    );
    expect(
      screen.queryByRole("heading", { level: 2, name: "距離の近い順" }),
    ).not.toBeInTheDocument();
    for (const areaName of ["神田", "九段南", OTHER_AREA_NAME]) {
      expect(
        screen.queryByRole("heading", { level: 2, name: areaName }),
      ).not.toBeInTheDocument();
    }

    const bandSections = distanceHeadings
      .map((heading) => heading.closest("section"))
      .filter((section): section is HTMLElement => section !== null);
    expect(bandSections).toHaveLength(expectedDistanceBands.length);
    expect(new Set(bandSections).size).toBe(expectedDistanceBands.length);

    const allLocationLinks = getLocationDetailLinks();
    const expectedLocationOrder = expectedDistanceBands.flatMap(
      ({ locations }) => locations,
    );
    expect(allLocationLinks).toHaveLength(distanceVisualLocations.length);
    expect(
      allLocationLinks.map((link) => baseText(link)),
    ).toEqual(expectedLocationOrder.map((name) => expect.stringContaining(name)));
    expect(allLocationLinks.map((link) => link.getAttribute("href"))).toEqual(
      distanceVisualLocations.map(
        (location) =>
          `/locations/location-detail/${encodeURIComponent(location.id)}`,
      ),
    );

    expectedDistanceBands.forEach(({ locations, areas }, index) => {
      const distanceSection = bandSections[index];
      if (!distanceSection) {
        throw new Error("distance-band section is missing from the public DOM");
      }

      const links = Array.from(
        distanceSection.querySelectorAll<HTMLAnchorElement>(
          'a[href^="/locations/location-detail/"]',
        ),
      );
      expect(links).toHaveLength(locations.length);
      expect(links.map((link) => baseText(link))).toEqual(
        locations.map((name) => expect.stringContaining(name)),
      );
      expect(
        links.map((link, linkIndex) =>
          baseText(getElementByBaseText(link, areas[linkIndex] ?? "")),
        ),
      ).toEqual(areas);
      expect(distanceSection.querySelector(".grid")).toHaveClass(
        "grid-cols-1",
        "md:grid-cols-2",
        "lg:grid-cols-2",
        "gap-4",
      );
    });
    expect(
      elementsByBaseText(
        document.body,
        (text) => text === LONG_AREA_SOURCE_NAME,
      ),
    ).toHaveLength(0);
  });

  it("keeps the data-provider Card description and every origin/dev link", async () => {
    await renderCategoryPage();

    const providerHeading = screen.getByRole("heading", {
      level: 2,
      name: "データ提供元",
    });
    const providerCard = providerHeading.closest("section");
    expect(providerCard).not.toBeNull();
    if (!providerCard) {
      throw new Error("data-provider Card was not rendered");
    }
    expectCardStructure(providerCard, "データ提供元");

    expect(
      elementsByBaseText(providerCard, (text) =>
        text.includes("このデータは誰でも使うことができます。"),
      ),
    ).not.toHaveLength(0);
    expect(
      elementsByBaseText(providerCard, (text) => text.includes("誤りがあれば")),
    ).not.toHaveLength(0);
    expect(
      elementsByBaseText(providerCard, (text) =>
        text.includes("よくわからなかったら、"),
      ),
    ).not.toHaveLength(0);
    const providerLinks = within(providerCard).getAllByRole("link");
    expect(providerLinks.map((link) => baseText(link))).toEqual([
      "千代田区区民施設向けデータ",
      "WheelMap",
      "OpenStreetMap",
      "こちらのフォーム",
    ]);
    expect(providerLinks.map((link) => link.getAttribute("href"))).toEqual([
      DATA_PROVIDER_SOURCE_HREF,
      DATA_PROVIDER_WHEELMAP_HREF,
      DATA_PROVIDER_OSM_HREF,
      DATA_PROVIDER_FORM_HREF,
    ]);
    expect(
      within(providerCard).getByRole("link", { name: "こちらのフォーム" }),
    ).toHaveAttribute("target", "_blank");
  });
});
