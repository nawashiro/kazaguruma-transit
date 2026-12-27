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
});
