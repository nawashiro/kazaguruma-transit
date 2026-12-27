import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { appConfig } from "@/lib/config/app-config";
import { checkRateLimit, getClientIp } from "@/lib/api/rate-limit";
import { registerMcpTools } from "@/lib/mcp/tools";
import { isAllowedOrigin } from "@/lib/mcp/origin";

const SERVER_INFO = {
  name: "kazaguruma-transit",
  version: "1.0.0",
};

const NOT_ALLOWED_METHOD_BODY = JSON.stringify({
  jsonrpc: "2.0",
  id: null,
  error: { code: -32000, message: "Method not allowed" },
});

function forbiddenResponse(): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32600,
        message: "Origin header is not allowed",
        data: { reason: "origin-not-allowed" },
      },
    }),
    {
      status: 403,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
    },
  );
}

function rateLimitedResponse(requestId: unknown, message: string): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: requestId ?? null,
      error: { code: -32000, message, data: { limitExceeded: true } },
    }),
    {
      status: 429,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
    },
  );
}

function methodNotAllowedResponse(): Response {
  return new Response(NOT_ALLOWED_METHOD_BODY, {
    status: 405,
    headers: {
      "content-type": "application/json",
      allow: "POST",
      "cache-control": "no-store",
    },
  });
}

function firstToolCallId(messages: unknown): { id: unknown } | null {
  if (!Array.isArray(messages)) {
    const single = messages as { method?: unknown; id?: unknown } | null;
    return single !== null &&
      typeof single === "object" &&
      single.method === "tools/call"
      ? { id: single.id }
      : null;
  }
  for (const message of messages) {
    if (
      message !== null &&
      typeof message === "object" &&
      (message as { method?: unknown }).method === "tools/call"
    ) {
      return { id: (message as { id?: unknown }).id };
    }
  }
  return null;
}

function createServer(): McpServer {
  const server = new McpServer(SERVER_INFO);
  registerMcpTools(server);
  return server;
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && !isAllowedOrigin(origin, appConfig.appUrl)) {
    return forbiddenResponse();
  }

  const bodyText = await request.text();
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(bodyText);
  } catch {
    parsedBody = bodyText;
  }

  const toolCall = firstToolCallId(parsedBody);
  if (toolCall !== null) {
    const limit = await checkRateLimit(getClientIp(request.headers));
    if (!limit.allowed) {
      return rateLimitedResponse(toolCall.id, limit.error);
    }
  }

  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request, { parsedBody });
  } finally {
    await server.close();
  }
}

export async function GET(): Promise<Response> {
  return methodNotAllowedResponse();
}

export async function DELETE(): Promise<Response> {
  return methodNotAllowedResponse();
}
