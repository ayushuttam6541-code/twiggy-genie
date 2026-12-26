import { NextRequest, NextResponse } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateUser } from "@/lib/auth";
import { createTwiggyMcpServer } from "@/mcp/create-server";

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateUser(request.headers.get("authorization"));

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired bearer token" },
        { status: 401 }
      );
    }

    const mcpServer = createTwiggyMcpServer(user);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    try {
      await mcpServer.connect(transport);
      return await transport.handleRequest(request);
    } finally {
      await transport.close().catch(() => undefined);
      await mcpServer.close().catch(() => undefined);
    }
  } catch (error) {
    console.error("Next.js /mcp route error:", error);
    return NextResponse.json({ error: "MCP server error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Use POST for MCP requests" },
    { status: 405, headers: { Allow: "POST" } }
  );
}
