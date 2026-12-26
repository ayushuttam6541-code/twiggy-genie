import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import { authenticateUser } from "@/lib/auth";
import { createTwiggyMcpServer } from "@/mcp/create-server";

const PORT = Number(process.env.MCP_PORT || 3001);

const httpServer = createServer(async (req, res) => {
  const pathname = new URL(req.url ?? "/", `http://localhost:${PORT}`).pathname;

  if (pathname !== "/mcp") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Not found" }));
    return;
  }

  if (req.method !== "POST") {
    res.writeHead(405, {
      "Content-Type": "application/json",
      Allow: "POST",
    });
    res.end(JSON.stringify({ error: "Use POST for MCP requests" }));
    return;
  }

  try {
    const user = await authenticateUser(
      req.headers.authorization ?? null
    );

    if (!user) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid or expired bearer token" }));
      return;
    }

    let rawBody = "";

    for await (const chunk of req) {
      rawBody += chunk.toString();

      if (rawBody.length > 1_000_000) {
        res.writeHead(413, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Request body too large" }));
        return;
      }
    }

    let body: unknown;
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON body" }));
        return;
      }
    }

    const mcpServer = createTwiggyMcpServer(user);

    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on("close", () => {
      void transport.close();
      void mcpServer.close();
    });

    await mcpServer.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "MCP server error" }));
    }
  }
});

httpServer.listen(PORT, () => {
  console.log(`Twiggy Genie MCP server running at http://localhost:${PORT}/mcp`);
});
