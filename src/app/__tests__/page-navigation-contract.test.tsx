import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Home from "../page";
import type { LocationArtifactReadResult } from "@/lib/location/location-artifact";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const mockReadLocationArtifact = jest.fn();

const mockArtifactResult: LocationArtifactReadResult = {
  status: "success",
  artifact: {
    status: "validated",
    sourceUris: {
      datasetJsonLdUri: "https://fixtures.example.test/dataset.jsonld",
      osmMirrorUri: "https://fixtures.example.test/mirrors/osm.json",
        townGeoJsonUri: "https://fixtures.example.test/chiyoda-towns.geojson",
      },
    sources: {
      routeDestinations: [
        {
          category: "行政・相談",
          categoryId: "1302",
          locations: [
            {
              id: "urn:uuid:00000000-0000-4000-8000-000000000201",
              name: "テスト施設",
              lat: 35.69,
              lng: 139.75,
            },
          ],
        },
      ],
      locations: [],
      townGeoJson: {
        type: "FeatureCollection",
        features: [],
      },
    },
    derivedRegions: {},
  },
};

jest.mock("@/lib/location/location-artifact", () => ({
  readLocationArtifact: (...args: unknown[]) => mockReadLocationArtifact(...args),
}));

jest.mock("@/components/features/IntegratedRouteDisplay", () => function MockIntegratedRouteDisplay() {
  return <div />;
});
jest.mock("@/components/features/RoutePdfExport", () => function MockRoutePdfExport() {
  return <div />;
});
jest.mock("@/components/ui/Button", () => function MockButton({ children }: { children: React.ReactNode }) {
  return <button>{children}</button>;
});

async function renderPublicHome() {
  const homeElement = await Home({ searchParams: Promise.resolve({}) });
  return render(<main id="main-content">{homeElement}</main>);
}

describe("Home navigation contract", () => {
  it("目的地ディープリンクを読み込み、初期画面を表示する", async () => {
    window.history.replaceState(
      {},
      "",
      "/?destination=" + encodeURIComponent(JSON.stringify({ lat: 35.7, lng: 139.78, address: "テスト目的地" })),
    );
    mockReadLocationArtifact.mockReturnValue(mockArtifactResult);

    await renderPublicHome();

    expect(await screen.findByText("テスト目的地")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });
});
