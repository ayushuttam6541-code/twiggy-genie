import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  addToCartForUser,
  cancelOrderForUser,
  CommerceError,
  getCartForUser,
  getRestaurantMenuForUser,
  placeOrderForUser,
  previewOrderForUser,
  searchRestaurantsForUser,
  trackOrderForUser,
} from "@/lib/commerce";
import { SafetyUser } from "@/lib/food-safety";

function toolError(error: unknown, fallback: string) {
  const message =
    error instanceof CommerceError ? error.message : fallback;
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

export function createTwiggyMcpServer(user: SafetyUser) {
  const mcpServer = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  mcpServer.registerTool(
    "search_restaurants",
    {
      title: "Search Restaurants",
      description:
        "Find open restaurants in the authenticated user's city. Results strictly respect their dietary preferences, allergens, and budget.",
      inputSchema: {
        query: z.string().optional(),
        cuisine: z.string().optional(),
        minRating: z.number().min(0).max(5).optional(),
        maxPrice: z.number().positive().optional(),
        vegOnly: z.boolean().optional(),
      },
    },
    async ({ query, cuisine, minRating, maxPrice, vegOnly }) => {
      try {
        const restaurants = await searchRestaurantsForUser(user, {
          query,
          cuisine,
          minRating,
          maxPrice,
          vegOnly,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  city: user.city,
                  count: restaurants.length,
                  restaurants: restaurants.slice(0, 12).map((r) => ({
                    id: r.id,
                    name: r.name,
                    city: r.city,
                    cuisine: r.cuisine,
                    rating: r.rating,
                    etaMinutes: r.etaMinutes,
                    etaLabel: r.etaLabel,
                    description: r.description,
                    eligibleDishCount: r.eligibleDishCount,
                    sampleDishes: r.dishes.slice(0, 3).map((dish) => ({
                      id: dish.id,
                      name: dish.name,
                      price: dish.price,
                      vegType: dish.vegType,
                      jainFriendly: dish.jainFriendly,
                      spiceLevel: dish.spiceLevel,
                    })),
                  })),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(error, "Unable to search restaurants.");
      }
    }
  );

  mcpServer.registerTool(
    "get_menu",
    {
      title: "Get Restaurant Menu",
      description:
        "Get an open restaurant's menu filtered by the authenticated user's dietary preferences, allergens, and budget.",
      inputSchema: {
        restaurantId: z.string().min(1),
      },
    },
    async ({ restaurantId }) => {
      try {
        const data = await getRestaurantMenuForUser(user, restaurantId, {
          includeClosed: false,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  restaurant: data.restaurant,
                  count: data.dishes.length,
                  dishes: data.dishes.map((dish) => ({
                    id: dish.id,
                    name: dish.name,
                    price: dish.price,
                    vegType: dish.vegType,
                    jainFriendly: dish.jainFriendly,
                    spiceLevel: dish.spiceLevel,
                    allergens: dish.allergens,
                    prepMinutes: dish.prepMinutes,
                    etaLabel: dish.eta.etaLabel,
                    rating: dish.rating,
                  })),
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(
          error,
          "Restaurant not found, closed, or unavailable in your city."
        );
      }
    }
  );

  mcpServer.registerTool(
    "add_to_cart",
    {
      title: "Add Dish to Cart",
      description:
        "Add a dish to the authenticated user's cart. Checks city, restaurant availability, diet, allergens, and full-cart budget.",
      inputSchema: {
        dishId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      },
    },
    async ({ dishId, quantity }) => {
      try {
        const added = await addToCartForUser(user, dishId, quantity);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                success: true,
                message: "Dish added to cart.",
                dish: added.dishName,
                dishId: added.dishId,
                quantity: added.quantity,
                unitPrice: added.unitPrice,
                cartTotal: added.cartTotal,
              }),
            },
          ],
        };
      } catch (error) {
        return toolError(error, "Unable to add dish to cart.");
      }
    }
  );

  mcpServer.registerTool(
    "view_cart",
    {
      title: "View Shopping Cart",
      description:
        "View the authenticated user's current cart with dish names, restaurant names, quantities, and total price.",
      inputSchema: {},
    },
    async () => {
      const cart = await getCartForUser(user);

      if (cart.items.length === 0) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                items: [],
                itemCount: 0,
                total: 0,
                budget: user.budget,
                remainingBudget: user.budget,
                message: "Your cart is currently empty.",
              }),
            },
          ],
        };
      }

      const items = cart.items.map((item) => ({
        dishId: item.dishId,
        dishName: item.dish.name,
        restaurant: item.dish.restaurant.name,
        quantity: item.quantity,
        unitPrice: item.dish.price,
        subtotal: item.dish.price * item.quantity,
      }));

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                items,
                itemCount: items.length,
                total: cart.total,
                budget: cart.budget,
                remainingBudget: cart.remainingBudget,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  mcpServer.registerTool(
    "preview_order",
    {
      title: "Preview Order",
      description:
        "Validate the user's cart and generate a temporary confirmation ID. Does not place the order.",
      inputSchema: {
        confirmHighValue: z.boolean().optional(),
      },
    },
    async ({ confirmHighValue }) => {
      try {
        const preview = await previewOrderForUser(user, {
          confirmHighValue: confirmHighValue === true,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  success: true,
                  message:
                    "Order preview created. Waiting for explicit user confirmation.",
                  ...preview,
                  currency: "INR",
                  orderPlaced: false,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(error, "Unable to preview order.");
      }
    }
  );

  mcpServer.registerTool(
    "place_order",
    {
      title: "Place Order",
      description:
        "Place an order only after the user has explicitly confirmed the order preview. Requires a valid confirmation ID and saved delivery address.",
      inputSchema: {
        confirmationId: z.string().min(1),
        confirmHighValue: z.boolean().optional(),
      },
    },
    async ({ confirmationId, confirmHighValue }) => {
      try {
        const placed = await placeOrderForUser(user, confirmationId, {
          confirmHighValue: confirmHighValue === true,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                success: true,
                message: "Order successfully placed!",
                ...placed,
              }),
            },
          ],
        };
      } catch (error) {
        return toolError(error, "Unable to place order.");
      }
    }
  );

  mcpServer.registerTool(
    "track_order",
    {
      title: "Track Order",
      description:
        "Track an order belonging to the authenticated user and return its lifecycle stages and ETA.",
      inputSchema: {
        orderId: z.string().min(1),
      },
    },
    async ({ orderId }) => {
      try {
        const order = await trackOrderForUser(user, orderId);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  orderId: order.id,
                  status: order.status,
                  label: order.label,
                  message: order.message,
                  etaMinutes: order.etaMinutes,
                  etaLabel: order.etaLabel,
                  isSimulated: order.isSimulated,
                  lifecycle: order.lifecycle,
                  total: order.total,
                  items: order.items.map((item) => ({
                    dish: item.name,
                    quantity: item.quantity,
                    price: item.price,
                  })),
                  createdAt: order.createdAt,
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        return toolError(
          error,
          "Order not found or you do not have permission to access it."
        );
      }
    }
  );

  mcpServer.registerTool(
    "cancel_order",
    {
      title: "Cancel Order",
      description:
        "Cancel the authenticated user's order if its status is PLACED or ACCEPTED.",
      inputSchema: {
        orderId: z.string().min(1),
      },
    },
    async ({ orderId }) => {
      try {
        const cancelled = await cancelOrderForUser(user, orderId);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                success: true,
                message: "Order successfully cancelled.",
                ...cancelled,
              }),
            },
          ],
        };
      } catch (error) {
        return toolError(error, "Unable to cancel order.");
      }
    }
  );

  return mcpServer;
}
