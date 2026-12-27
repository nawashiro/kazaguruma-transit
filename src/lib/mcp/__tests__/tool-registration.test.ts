/** @jest-environment node */
jest.mock("server-only", () => ({}), { virtual: true });

const registered: Array<{
  name: string;
  description?: string;
  inputSchema?: unknown;
  outputSchema?: unknown;
}> = [];

jest.mock("@modelcontextprotocol/sdk/server/mcp.js", () => ({
  McpServer: class {
    registerTool(
      name: string,
      config: { description?: string; inputSchema?: unknown; outputSchema?: unknown },
    ) {
      registered.push({ name, ...config });
    }
  },
}));

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerMcpTools } from "../tools";

describe("MCPツールの登録", () => {
  beforeAll(() => {
    registerMcpTools(new McpServer({ name: "test", version: "1" }) as never);
  });

  it("提供する15本のツールを登録する", () => {
    expect(registered.map((tool) => tool.name)).toEqual([
      "search_route",
      "search_places",
      "reverse_geocode",
      "list_place_categories",
      "list_places",
      "get_place",
      "list_bus_routes",
      "search_stops",
      "get_timetable",
      "get_bus_stop_advice",
      "list_discussions",
      "get_discussion",
      "generate_route_pdf",
      "generate_location_access_pdf",
      "get_licenses",
    ]);
  });

  it("すべてのツールに説明と入力スキーマがある", () => {
    for (const tool of registered) {
      expect(tool.description?.trim().length ?? 0).toBeGreaterThan(0);
      expect(tool.inputSchema).toBeDefined();
    }
  });

  it("書き込みや変更を行うツールを含まない", () => {
    for (const tool of registered) {
      expect(tool.name).not.toMatch(/post|create|update|delete|send|publish/u);
    }
  });

  it("経路検索の説明に停留所のアドバイスを含むことを書く", () => {
    const searchRoute = registered.find((tool) => tool.name === "search_route");
    expect(searchRoute?.description).toMatch(/アドバイス/u);
    expect(searchRoute?.description).toMatch(/stopAdvice/u);
    expect(searchRoute?.description).toMatch(/停留所/u);
  });

  it("停留所アドバイスの説明に個別に調べる用途を書く", () => {
    const advice = registered.find((tool) => tool.name === "get_bus_stop_advice");
    expect(advice?.description).toMatch(/個別/u);
    expect(advice?.description).toMatch(/経路/u);
  });
});
