import { resolveFacilityDestination } from "../destination-facility-resolver";
import type { LocationArtifact } from "../location-artifact";

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

function artifactWith(
  overrides: Record<string, unknown> = {},
): LocationArtifact {
  const location = {
    id: FACILITY_ID,
    name: "皇居三の丸尚蔵館",
    lat: 35.6865,
    lng: 139.7589,
    walkMeters: 963,
    relatedPages: [],
    osmElement: { type: "node" as const, id: 1 },
    wheelchair: "yes" as const,
    osmEditUrl: "https://www.openstreetmap.org/edit?node=1",
    ...overrides,
  };
  return {
    status: "validated",
    sourceUris: {
      datasetJsonLdUri: "https://example.test/dataset.jsonld",
      osmMirrorUri: "https://example.test/osm.json",
      townGeoJsonUri: "https://example.test/towns.geojson",
    },
    sources: {
      routeDestinations: [
        {
          category: "行政",
          categoryId: "1302",
          locations: [
            {
              id: FACILITY_ID,
              name: "皇居三の丸尚蔵館",
              lat: 35.6865,
              lng: 139.7589,
              walkMeters: 963,
            },
          ],
        },
      ],
      locations: [
        {
          category: "行政",
          categoryId: "1302",
          locations: [location],
        },
      ],
      townGeoJson: { type: "FeatureCollection", features: [] },
    },
    derivedRegions: { [FACILITY_ID]: "千代田" },
  } as LocationArtifact;
}

describe("施設IDから入力画面へ渡す目的地", () => {
  it("施設名と座標、徒歩距離を確定済みの目的地として返す", () => {
    expect(resolveFacilityDestination(artifactWith(), FACILITY_ID)).toEqual({
      lat: 35.6865,
      lng: 139.7589,
      address: "皇居三の丸尚蔵館",
      walkMeters: 963,
      facilityId: FACILITY_ID,
    });
  });

  it("一覧に掲載していない施設でも場所詳細にあれば解決する", () => {
    const artifact = artifactWith();
    artifact.sources.routeDestinations = [
      {
        category: "行政",
        categoryId: "1302",
        locations: [
          {
            id: "urn:uuid:00000000-0000-4000-8000-000000000002",
            name: "別の施設",
            lat: 35.69,
            lng: 139.75,
            walkMeters: 100,
          },
        ],
      },
    ];

    expect(
      resolveFacilityDestination(artifact, FACILITY_ID)?.address,
    ).toBe("皇居三の丸尚蔵館");
  });

  it("徒歩距離のない施設でも目的地として確定する", () => {
    const destination = resolveFacilityDestination(
      artifactWith({ walkMeters: undefined }),
      FACILITY_ID,
    );

    expect(destination).not.toBeNull();
    expect(destination).not.toHaveProperty("walkMeters");
  });

  it.each([
    ["形式が不正", "kanda-city-office"],
    ["該当なし", "urn:uuid:00000000-0000-4000-8000-0000000000ff"],
  ])("施設IDが%sなら確定しない", (_label, facilityId) => {
    expect(resolveFacilityDestination(artifactWith(), facilityId)).toBeNull();
  });
});
