import type { IncomingMessage, ServerResponse } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { MCP_ENABLED } from "../../config/index.js";
import { authenticateMcpRequest } from "./auth.js";
import { createMcpServer } from "./tools.js";

// ── MCP HTTP handler ────────────────────────────────────────────────────────
// Stateless Streamable HTTP: one transport per request, JSON responses
// only (no SSE stream), so the endpoint survives restarts and scales
// horizontally. Mounted in front of the Hono app in index.ts.

const MAX_BODY_BYTES = 1_000_000;

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): void {
  res.writeHead(status, {
    "Content-Type": "application/json",
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

export async function handleMcpRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  // Auth is a Bearer token, not cookies, so reflecting the caller's
  // Origin is safe here (no credentialed browser requests are possible).
  const requestOrigin = req.headers.origin;
  if (requestOrigin) {
    res.setHeader("Access-Control-Allow-Origin", requestOrigin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version",
  );
  res.setHeader(
    "Access-Control-Expose-Headers",
    "Mcp-Session-Id, WWW-Authenticate",
  );

  if (!MCP_ENABLED) {
    sendJson(res, 404, { error: "MCP server is disabled" });
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
    });
    res.end();
    return;
  }

  if (req.method !== "POST") {
    sendJson(
      res,
      405,
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: "Method not allowed" },
      },
      { Allow: "POST, OPTIONS" },
    );
    return;
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      sendJson(res, 413, {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: "Request body too large" },
      });
      return;
    }
    chunks.push(chunk as Buffer);
  }

  const rawBody = Buffer.concat(chunks);
  const authOrResponse = await authenticateMcpRequest(req, rawBody);
  if (authOrResponse instanceof Response) {
    const responseHeaders: Record<string, string> = {};
    authOrResponse.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });
    res.writeHead(authOrResponse.status, responseHeaders);
    res.end(await authOrResponse.text());
    return;
  }
  const auth = authOrResponse;

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody.toString("utf8"));
  } catch {
    sendJson(res, 400, {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: "Parse error" },
    });
    return;
  }

  const server = createMcpServer(auth);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, parsedBody);
}
