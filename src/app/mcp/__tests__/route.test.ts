/** @jest-environment node */
jest.mock("server-only", () => ({}), { virtual: true });

const mockPing = jest.fn();
const mockCheckRateLimit = jest.fn();

jest.mock("@/lib/api/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  getClientIp: (headers: Pick<Headers, "get">) => {
    const forwarded = headers.get("x-forwarded-for");
    return forwarded ? forwarded.split(",")[0].trim() : "0.0.0.0";
  },
}));

jest.mock("@/lib/mcp/tools", () => ({
  registerMcpTools: (server: {
    registerTool: (
      name: string,
      config: { description?: string },
      handler: () => Promise<{ content: Array<{ type: "text"; text: string }> }>,
    ) => void;
  }) => {
    server.registerTool("ping", { description: "確認用" }, async () => {
      mockPing();
      return { content: [{ type: "text", text: "pong" }] };
    });
  },
}));

import { POST, GET, DELETE } from "../route";

const HEADERS = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};

function mcpRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers: { ...HEADERS, ...headers },
    body: JSON.stringify(body),
  });
}

async function jsonOf(response: Response): Promise<{
  result?: Record<string, unknown>;
  error?: { code: number; message: string; data?: Record<string, unknown> };
}> {
  return (await response.json()) as never;
}

const INIT = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "test", version: "1.0.0" },
  },
};

const TOOLS_LIST = { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} };

function toolsCall(name: string, args: Record<string, unknown> = {}) {
  return {
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name, arguments: args },
  };
}

describe("/mcp のRoute Handler", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true });
  });

  it("initializeに応答し、Mcp-Session-Idを発行しない", async () => {
    const response = await POST(mcpRequest(INIT));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("mcp-session-id")).toBeNull();
    const body = await jsonOf(response);
    expect(body.result).toEqual(
      expect.objectContaining({
        protocolVersion: expect.any(String),
        serverInfo: expect.objectContaining({ name: expect.any(String) }),
      }),
    );
  });

  it("tools/listで登録済みツールの名前、説明、入力スキーマを返す", async () => {
    const response = await POST(mcpRequest(TOOLS_LIST));

    expect(response.status).toBe(200);
    const body = await jsonOf(response);
    expect(body.result?.tools).toEqual([
      expect.objectContaining({
        name: "ping",
        description: "確認用",
        inputSchema: expect.objectContaining({ type: "object" }),
      }),
    ]);
  });

  it("tools/callでツールを実行して結果を返す", async () => {
    const response = await POST(mcpRequest(toolsCall("ping")));

    expect(response.status).toBe(200);
    const body = await jsonOf(response);
    expect(body.result).toEqual({
      content: [{ type: "text", text: "pong" }],
    });
    expect(mockPing).toHaveBeenCalledTimes(1);
  });

  it("未対応のメソッドにJSON-RPCのエラーを返す", async () => {
    const response = await POST(
      mcpRequest({ jsonrpc: "2.0", id: 9, method: "resources/list", params: {} }),
    );

    expect(response.status).toBe(200);
    const body = await jsonOf(response);
    expect(body.error).toEqual(
      expect.objectContaining({ code: -32601, message: expect.any(String) }),
    );
  });

  it("不正なJSONにパースエラーを返す", async () => {
    const response = await POST(
      new Request("http://localhost/mcp", {
        method: "POST",
        headers: HEADERS,
        body: "{not json",
      }),
    );

    expect(response.status).toBe(400);
    const body = await jsonOf(response);
    expect(body.error?.code).toBe(-32700);
  });

  it("許可外のOriginからの要求を拒否する", async () => {
    const response = await POST(
      mcpRequest(toolsCall("ping"), { origin: "https://example.invalid" }),
    );

    expect(response.status).toBe(403);
    expect(mockPing).not.toHaveBeenCalled();
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });

  it("appUrlと同じOriginとローカル開発のOriginを許可する", async () => {
    for (const origin of [
      "http://localhost:3000",
      "http://127.0.0.1:3100",
    ]) {
      const response = await POST(mcpRequest(TOOLS_LIST, { origin }));
      expect(response.status).toBe(200);
    }
  });

  it("Originのない要求を受け付ける", async () => {
    const response = await POST(mcpRequest(TOOLS_LIST));

    expect(response.status).toBe(200);
  });

  it("tools/callの入口でレート制限を一度だけ数える", async () => {
    const response = await POST(
      mcpRequest(toolsCall("ping"), { "x-forwarded-for": "192.0.2.1, proxy" }),
    );

    expect(response.status).toBe(200);
    expect(mockCheckRateLimit).toHaveBeenCalledTimes(1);
    expect(mockCheckRateLimit).toHaveBeenCalledWith("192.0.2.1");
  });

  it("initializeとtools/listではレート制限を数えない", async () => {
    await POST(mcpRequest(INIT));
    await POST(mcpRequest(TOOLS_LIST));

    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });

  it("レート制限の上限ではツールを実行せず、制限のエラーを返す", async () => {
    mockCheckRateLimit.mockResolvedValue({
      allowed: false,
      error: "レート制限を超えました。1時間後に再度お試しください。",
    });

    const response = await POST(mcpRequest(toolsCall("ping")));

    expect(response.status).toBe(429);
    const body = await jsonOf(response);
    expect(body.error).toEqual({
      code: -32000,
      message: "レート制限を超えました。1時間後に再度お試しください。",
      data: { limitExceeded: true },
    });
    expect(mockPing).not.toHaveBeenCalled();
  });

  it("POST以外のメソッドを405で拒否する", async () => {
    const get = await GET();
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    const del = await DELETE();
    expect(del.status).toBe(405);
  });
});
