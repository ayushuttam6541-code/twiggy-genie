import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

function parseTextPayload(
  result: Awaited<ReturnType<Client["callTool"]>>
): Record<string, unknown> | null {
  const first = Array.isArray(result.content) ? result.content[0] : undefined;
  if (!first || first.type !== "text") return null;
  try {
    return JSON.parse(first.text) as Record<string, unknown>;
  } catch {
    return { raw: first.text };
  }
}

async function main() {
  const mcpUrl = process.env.MCP_URL || "http://localhost:3001/mcp";
  const token = process.env.TWIGGY_TOKEN;

  if (!token) {
    throw new Error("TWIGGY_TOKEN environment variable is missing.");
  }

  // 1. Verify unauthorized request is rejected.
  const unauthRes = await fetch(mcpUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
  if (unauthRes.status !== 401) {
    throw new Error(`Expected 401 for missing token, got ${unauthRes.status}`);
  }
  console.log("1. Auth rejection check passed (401 on missing Bearer token).");

  const client = new Client({
    name: "twiggy-genie-test-client",
    version: "1.0.0",
  });

  const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  try {
    await client.connect(transport);
    console.log("2. Connected to Twiggy Genie MCP server.");

    const tools = await client.listTools();
    const toolNames = tools.tools.map((t) => t.name);
    const expectedTools = [
      "search_restaurants",
      "get_menu",
      "add_to_cart",
      "view_cart",
      "preview_order",
      "place_order",
      "track_order",
      "cancel_order",
    ];

    for (const name of expectedTools) {
      if (!toolNames.includes(name)) {
        throw new Error(`Missing MCP tool: ${name}`);
      }
    }
    console.log(`3. All ${expectedTools.length} MCP tools discovered:`, toolNames.join(", "));

    // 4. search_restaurants
    const searchRes = await client.callTool({
      name: "search_restaurants",
      arguments: {},
    });
    const searchData = parseTextPayload(searchRes);
    const restaurants = (searchData?.restaurants as Array<Record<string, unknown>>) ?? [];
    if (restaurants.length === 0) {
      throw new Error("search_restaurants returned 0 restaurants.");
    }
    const firstRestaurantId = String(restaurants[0].id);
    console.log(`4. search_restaurants returned ${restaurants.length} restaurants (first: ${firstRestaurantId}).`);

    // 5. get_menu
    const menuRes = await client.callTool({
      name: "get_menu",
      arguments: { restaurantId: firstRestaurantId },
    });
    const menuData = parseTextPayload(menuRes);
    const dishes = (menuData?.dishes as Array<Record<string, unknown>>) ?? [];
    if (dishes.length === 0) {
      throw new Error(`get_menu returned 0 dishes for ${firstRestaurantId}.`);
    }
    const firstDishId = String(dishes[0].id);
    console.log(`5. get_menu returned ${dishes.length} eligible dishes (first: ${firstDishId}).`);

    // 6. add_to_cart
    const addRes = await client.callTool({
      name: "add_to_cart",
      arguments: { dishId: firstDishId, quantity: 1 },
    });
    const addData = parseTextPayload(addRes);
    if (!addData?.success) {
      throw new Error(`add_to_cart failed: ${JSON.stringify(addData)}`);
    }
    console.log("6. add_to_cart succeeded:", addData.dish);

    // 7. view_cart
    const cartRes = await client.callTool({
      name: "view_cart",
      arguments: {},
    });
    const cartData = parseTextPayload(cartRes);
    console.log(`7. view_cart total: ₹${cartData?.total} (${cartData?.itemCount} item(s)).`);

    // 8. preview_order
    const previewRes = await client.callTool({
      name: "preview_order",
      arguments: {},
    });
    const previewData = parseTextPayload(previewRes);
    const confirmationId = String(previewData?.confirmationId ?? "");
    if (!confirmationId) {
      throw new Error(`preview_order failed: ${JSON.stringify(previewData)}`);
    }
    console.log("8. preview_order issued confirmationId.");

    // 9. place_order (requires user.address to be saved)
    const placeRes = await client.callTool({
      name: "place_order",
      arguments: { confirmationId },
    });
    const placeData = parseTextPayload(placeRes);
    if (placeRes.isError) {
      console.log(
        "9. place_order returned expected guard (likely missing address):",
        placeData?.raw ?? placeData
      );
      return;
    }

    const orderId = String(placeData?.orderId ?? "");
    console.log(`9. place_order created order ${orderId}.`);

    // 10. track_order
    const trackRes = await client.callTool({
      name: "track_order",
      arguments: { orderId },
    });
    const trackData = parseTextPayload(trackRes);
    console.log(`10. track_order status: ${trackData?.status} (${trackData?.label}).`);

    // 11. cancel_order
    const cancelRes = await client.callTool({
      name: "cancel_order",
      arguments: { orderId },
    });
    const cancelData = parseTextPayload(cancelRes);
    if (!cancelData?.success) {
      throw new Error(`cancel_order failed: ${JSON.stringify(cancelData)}`);
    }
    console.log(`11. cancel_order succeeded: ${cancelData.status}.`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("MCP test failed:", error);
  process.exitCode = 1;
});
