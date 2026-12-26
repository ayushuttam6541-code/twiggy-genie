import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  calculateDeliveryEta,
  getDishViolationReason,
  HIGH_VALUE_ORDER_THRESHOLD,
  isDishAllowedForUser,
  isValidDeliveryAddress,
  normalizeAddress,
  SafetyUser,
  sanitizeUntrustedText,
  validateCartItemsForUser,
} from "@/lib/food-safety";
import {
  buildOrderLifecycle,
  getNextOrderStatus,
} from "@/lib/order-lifecycle";

export class CommerceError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status = 400,
    code = "COMMERCE_ERROR",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function searchRestaurantsForUser(
  user: SafetyUser,
  filters: {
    query?: string;
    cuisine?: string;
    minRating?: number;
    maxPrice?: number;
    vegOnly?: boolean;
  } = {}
) {
  const minRating = filters.minRating ?? 0;
  const maxPrice = filters.maxPrice ?? user.budget;

  if (
    !Number.isFinite(minRating) ||
    !Number.isFinite(maxPrice) ||
    minRating < 0 ||
    minRating > 5 ||
    maxPrice <= 0
  ) {
    throw new CommerceError("Invalid search filters", 400, "INVALID_FILTERS");
  }

  const priceLimit = Math.min(maxPrice, user.budget);
  const q = filters.query?.trim().toLowerCase() ?? "";

  const restaurants = await prisma.restaurant.findMany({
    where: {
      city: {
        equals: user.city,
        mode: "insensitive",
      },
      isOpen: true,
      ...(filters.cuisine
        ? { cuisine: { contains: filters.cuisine.trim(), mode: "insensitive" } }
        : {}),
      rating: { gte: minRating },
    },
    include: {
      dishes: {
        orderBy: { rating: "desc" },
      },
    },
    orderBy: { rating: "desc" },
    take: 60,
  });

  const filtered = restaurants
    .map((restaurant) => {
      const eligibleDishes = restaurant.dishes.filter((dish) => {
        if (filters.vegOnly && dish.vegType.trim().toLowerCase() !== "veg") {
          return false;
        }
        if (!isDishAllowedForUser(dish, user, priceLimit)) {
          return false;
        }
        if (q) {
          const matchesQuery =
            dish.name.toLowerCase().includes(q) ||
            dish.id.toLowerCase().includes(q) ||
            restaurant.name.toLowerCase().includes(q) ||
            restaurant.cuisine.toLowerCase().includes(q);
          if (!matchesQuery) return false;
        }
        return true;
      });

      const avgPrep =
        eligibleDishes.length > 0
          ? Math.round(
              eligibleDishes.reduce((s, d) => s + d.prepMinutes, 0) /
                eligibleDishes.length
            )
          : 15;

      const eta = calculateDeliveryEta(avgPrep, restaurant);

      return {
        id: restaurant.id,
        name: restaurant.name,
        city: restaurant.city,
        cuisine: restaurant.cuisine,
        description: sanitizeUntrustedText(restaurant.description),
        lat: restaurant.lat,
        lng: restaurant.lng,
        rating: restaurant.rating,
        openHours: restaurant.openHours,
        isOpen: restaurant.isOpen,
        priceBand: restaurant.priceBand,
        etaMinutes: eta.etaMinutes,
        etaLabel: eta.etaLabel,
        eligibleDishCount: eligibleDishes.length,
        dishes: eligibleDishes.slice(0, 5),
      };
    })
    .filter((r) => r.eligibleDishCount > 0)
    .slice(0, 30);

  return filtered;
}

export async function getRestaurantMenuForUser(
  user: SafetyUser,
  restaurantId: string,
  options: { includeClosed?: boolean } = {}
) {
  const restaurant = await prisma.restaurant.findFirst({
    where: {
      id: restaurantId,
      city: {
        equals: user.city,
        mode: "insensitive",
      },
      ...(options.includeClosed ? {} : { isOpen: true }),
    },
    include: {
      dishes: {
        orderBy: { rating: "desc" },
      },
    },
  });

  if (!restaurant) {
    throw new CommerceError(
      "Restaurant not found, closed, or unavailable in your city.",
      404,
      "RESTAURANT_NOT_FOUND"
    );
  }

  const dishes = restaurant.dishes
    .filter((dish) => isDishAllowedForUser(dish, user, user.budget))
    .map((dish) => ({
      ...dish,
      eta: calculateDeliveryEta(dish.prepMinutes, restaurant),
    }));

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      description: sanitizeUntrustedText(restaurant.description),
      rating: restaurant.rating,
      openHours: restaurant.openHours,
      isOpen: restaurant.isOpen,
    },
    dishes,
  };
}

export async function getCartForUser(user: SafetyUser) {
  const cart = await prisma.cart.findFirst({
    where: { userId: user.id },
    include: {
      items: {
        include: {
          dish: {
            include: { restaurant: true },
          },
        },
      },
    },
  });

  if (!cart) {
    return {
      cartId: null,
      items: [],
      total: 0,
      budget: user.budget,
      remainingBudget: user.budget,
    };
  }

  const total = cart.items.reduce(
    (sum, item) => sum + item.dish.price * item.quantity,
    0
  );

  return {
    cartId: cart.id,
    items: cart.items,
    total,
    budget: user.budget,
    remainingBudget: user.budget - total,
  };
}

export async function addToCartForUser(
  user: SafetyUser,
  dishId: string,
  quantity = 1
) {
  if (
    typeof dishId !== "string" ||
    !dishId.trim() ||
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 20
  ) {
    throw new CommerceError("Invalid dish or quantity", 400, "INVALID_INPUT");
  }

  const dish = await prisma.dish.findUnique({
    where: { id: dishId.trim() },
    include: { restaurant: true },
  });

  if (!dish) {
    throw new CommerceError("Dish not found", 404, "DISH_NOT_FOUND");
  }

  if (
    dish.restaurant.city.trim().toLowerCase() !== user.city.trim().toLowerCase()
  ) {
    throw new CommerceError(
      "Dish not available in your city",
      404,
      "CITY_MISMATCH"
    );
  }

  const violation = getDishViolationReason(dish, user);
  if (violation) {
    throw new CommerceError(violation, 400, "SAFETY_VIOLATION");
  }

  const cart =
    (await prisma.cart.findFirst({
      where: { userId: user.id },
    })) ??
    (await prisma.cart.create({
      data: { userId: user.id },
    }));

  const cartItems = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    include: { dish: true },
  });

  const existingItem = cartItems.find((item) => item.dishId === dish.id);
  const newQuantity = (existingItem?.quantity ?? 0) + quantity;

  if (newQuantity > 20) {
    throw new CommerceError(
      "Maximum quantity per dish is 20",
      400,
      "QUANTITY_LIMIT"
    );
  }

  const otherItemsTotal = cartItems.reduce((sum, item) => {
    if (item.dishId === dish.id) return sum;
    return sum + item.dish.price * item.quantity;
  }, 0);

  const newCartTotal = otherItemsTotal + dish.price * newQuantity;

  if (newCartTotal > user.budget) {
    throw new CommerceError(
      `Cart total ₹${newCartTotal} exceeds your budget of ₹${user.budget}`,
      400,
      "BUDGET_EXCEEDED"
    );
  }

  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQuantity },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        dishId: dish.id,
        quantity,
      },
    });
  }

  return {
    cartId: cart.id,
    dishId: dish.id,
    dishName: dish.name,
    quantity: newQuantity,
    unitPrice: dish.price,
    cartTotal: newCartTotal,
  };
}

export async function updateCartItemForUser(
  user: SafetyUser,
  dishId: string,
  quantity: number
) {
  if (
    typeof dishId !== "string" ||
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > 20
  ) {
    throw new CommerceError(
      "Invalid dishId or quantity",
      400,
      "INVALID_INPUT"
    );
  }

  const cart = await prisma.cart.findFirst({
    where: { userId: user.id },
    include: {
      items: {
        include: { dish: true },
      },
    },
  });

  if (!cart) {
    throw new CommerceError("Cart not found", 404, "CART_NOT_FOUND");
  }

  const existingItem = cart.items.find((item) => item.dishId === dishId);
  if (!existingItem) {
    throw new CommerceError("Item not found in cart", 404, "ITEM_NOT_FOUND");
  }

  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: existingItem.id } });
    return { removed: true, dishId };
  }

  const otherItemsTotal = cart.items.reduce((sum, item) => {
    if (item.dishId === dishId) return sum;
    return sum + item.dish.price * item.quantity;
  }, 0);

  const newTotal = otherItemsTotal + existingItem.dish.price * quantity;
  if (newTotal > user.budget) {
    throw new CommerceError(
      `Cart total ₹${newTotal} exceeds your budget of ₹${user.budget}`,
      400,
      "BUDGET_EXCEEDED"
    );
  }

  await prisma.cartItem.update({
    where: { id: existingItem.id },
    data: { quantity },
  });

  return { removed: false, dishId, quantity, cartTotal: newTotal };
}

export async function clearCartForUser(user: SafetyUser, dishId?: string | null) {
  const cart = await prisma.cart.findFirst({
    where: { userId: user.id },
  });

  if (!cart) {
    return { cleared: true };
  }

  if (dishId) {
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id, dishId },
    });
  } else {
    await prisma.cartItem.deleteMany({
      where: { cartId: cart.id },
    });
  }

  return { cleared: true };
}

export async function previewOrderForUser(
  user: SafetyUser,
  options: { confirmHighValue?: boolean } = {}
) {
  const cart = await prisma.cart.findFirst({
    where: { userId: user.id },
    include: {
      items: {
        include: {
          dish: {
            include: { restaurant: true },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new CommerceError("Your cart is empty", 400, "CART_EMPTY");
  }

  const validation = validateCartItemsForUser(cart.items, user);

  if (!validation.ok) {
    const budgetOnly =
      validation.violations.length === 1 &&
      validation.total > user.budget;
    throw new CommerceError(
      budgetOnly
        ? "Cart exceeds your saved budget"
        : "Cart has safety or availability issues",
      400,
      budgetOnly ? "BUDGET_EXCEEDED" : "SAFETY_VIOLATION",
      {
        violations: validation.violations,
        total: validation.total,
        budget: user.budget,
      }
    );
  }

  if (validation.requiresHighValueConfirmation && !options.confirmHighValue) {
    throw new CommerceError(
      `Order exceeds ₹${HIGH_VALUE_ORDER_THRESHOLD}. Please confirm your intention again.`,
      409,
      "HIGH_VALUE_CONFIRMATION_REQUIRED",
      {
        requiresAdditionalConfirmation: true,
        total: validation.total,
      }
    );
  }

  // Clean up expired confirmations for this user.
  await prisma.orderConfirmation.deleteMany({
    where: {
      userId: user.id,
      expiresAt: { lte: new Date() },
    },
  });

  const confirmationId = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256")
    .update(confirmationId)
    .digest("hex");

  await prisma.orderConfirmation.create({
    data: {
      tokenHash,
      userId: user.id,
      cartId: cart.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });

  const maxPrep = Math.max(...cart.items.map((i) => i.dish.prepMinutes));
  const eta = calculateDeliveryEta(maxPrep, cart.items[0]?.dish.restaurant);

  return {
    confirmationId,
    expiresInMinutes: 10,
    deliveryAddress: normalizeAddress(user.address),
    addressMissing: !isValidDeliveryAddress(user.address),
    etaMinutes: eta.etaMinutes,
    etaLabel: eta.etaLabel,
    items: cart.items.map((item) => ({
      dishId: item.dishId,
      dish: item.dish.name,
      restaurant: item.dish.restaurant.name,
      quantity: item.quantity,
      unitPrice: item.dish.price,
      subtotal: item.dish.price * item.quantity,
    })),
    total: validation.total,
  };
}

export async function placeOrderForUser(
  user: SafetyUser,
  confirmationId: string,
  options: { confirmHighValue?: boolean } = {}
) {
  if (!isValidDeliveryAddress(user.address)) {
    throw new CommerceError(
      "Delivery address is required. Please add your address before placing an order.",
      400,
      "ADDRESS_REQUIRED"
    );
  }

  if (typeof confirmationId !== "string" || confirmationId.trim().length < 20) {
    throw new CommerceError(
      "Valid confirmationId required",
      400,
      "INVALID_CONFIRMATION"
    );
  }

  const tokenHash = createHash("sha256")
    .update(confirmationId.trim())
    .digest("hex");

  const result = await prisma.$transaction(async (tx) => {
    const confirmation = await tx.orderConfirmation.findUnique({
      where: { tokenHash },
    });

    if (
      !confirmation ||
      confirmation.userId !== user.id ||
      confirmation.expiresAt <= new Date()
    ) {
      throw new CommerceError(
        "Confirmation ID is invalid or expired",
        400,
        "INVALID_CONFIRMATION"
      );
    }

    const cart = await tx.cart.findUnique({
      where: { id: confirmation.cartId },
      include: {
        items: {
          include: {
            dish: {
              include: { restaurant: true },
            },
          },
        },
      },
    });

    if (!cart || cart.userId !== user.id || cart.items.length === 0) {
      throw new CommerceError(
        "Cart is empty or no longer available",
        400,
        "CART_CHANGED"
      );
    }

    const validation = validateCartItemsForUser(cart.items, user);
    if (!validation.ok) {
      throw new CommerceError(
        validation.violations[0] ?? "Order validation failed",
        400,
        "VALIDATION_FAILED",
        { violations: validation.violations }
      );
    }

    if (validation.requiresHighValueConfirmation && !options.confirmHighValue) {
      throw new CommerceError(
        `Order exceeds ₹${HIGH_VALUE_ORDER_THRESHOLD}. Explicit high-value confirmation is required.`,
        409,
        "HIGH_VALUE_CONFIRMATION_REQUIRED",
        {
          requiresAdditionalConfirmation: true,
          total: validation.total,
        }
      );
    }

    const order = await tx.order.create({
      data: {
        userId: user.id,
        status: "PLACED",
        total: validation.total,
        items: {
          create: cart.items.map((item) => ({
            dishId: item.dishId,
            quantity: item.quantity,
            price: item.dish.price,
          })),
        },
      },
    });

    await tx.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    await tx.orderConfirmation.delete({
      where: { id: confirmation.id },
    });

    const maxPrep = Math.max(...cart.items.map((i) => i.dish.prepMinutes));
    const eta = calculateDeliveryEta(maxPrep, cart.items[0]?.dish.restaurant);

    return {
      order,
      eta,
    };
  });

  return {
    orderId: result.order.id,
    status: result.order.status,
    total: result.order.total,
    deliveryAddress: normalizeAddress(user.address),
    etaMinutes: result.eta.etaMinutes,
    etaLabel: result.eta.etaLabel,
  };
}

export function formatTrackedOrder(order: {
  id: string;
  status: string;
  total: number;
  createdAt: Date;
  items: Array<{
    quantity: number;
    price: number;
    dish: {
      name: string;
      prepMinutes?: number;
      restaurant?: {
        name: string;
        city: string;
        lat: number;
        lng: number;
      };
    };
  }>;
}) {
  const lifecycle = buildOrderLifecycle(order.status);
  const maxPrep =
    order.items.length > 0
      ? Math.max(...order.items.map((i) => i.dish.prepMinutes ?? 15))
      : 15;
  const eta = calculateDeliveryEta(maxPrep, order.items[0]?.dish.restaurant);

  return {
    id: order.id,
    status: order.status,
    label: lifecycle.label,
    message: lifecycle.message,
    total: order.total,
    etaMinutes: order.status === "DELIVERED" ? 0 : eta.etaMinutes,
    etaLabel: order.status === "DELIVERED" ? "Delivered" : eta.etaLabel,
    isSimulated: true,
    items: order.items.map((item) => ({
      name: item.dish.name,
      quantity: item.quantity,
      price: item.price,
    })),
    lifecycle: {
      currentStep: lifecycle.currentStep,
      totalSteps: lifecycle.totalSteps,
      steps: lifecycle.steps,
    },
    createdAt: order.createdAt,
  };
}

export async function listOrdersForUser(user: SafetyUser) {
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: {
      items: {
        include: {
          dish: {
            include: { restaurant: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return orders.map(formatTrackedOrder);
}

export async function trackOrderForUser(user: SafetyUser, orderId: string) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId: user.id,
    },
    include: {
      items: {
        include: {
          dish: {
            include: { restaurant: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new CommerceError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  return formatTrackedOrder(order);
}

export async function advanceOrderForUser(
  user: SafetyUser,
  orderId: string,
  requestedStatus?: string | null
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId: user.id,
    },
  });

  if (!order) {
    throw new CommerceError("Order not found", 404, "ORDER_NOT_FOUND");
  }

  if (order.status === "CANCELLED") {
    throw new CommerceError(
      "Cancelled orders cannot progress",
      400,
      "ORDER_CANCELLED"
    );
  }

  const nextAllowed = getNextOrderStatus(order.status);
  if (!nextAllowed) {
    throw new CommerceError(
      "Order has already been delivered",
      400,
      "ALREADY_DELIVERED"
    );
  }

  // Enforce strict sequential forward-only transitions (no jumping backward or skipping).
  if (requestedStatus && requestedStatus.toUpperCase() !== nextAllowed) {
    throw new CommerceError(
      `Invalid status transition from ${order.status} to ${requestedStatus}. Next valid stage is ${nextAllowed}.`,
      400,
      "INVALID_TRANSITION"
    );
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { status: nextAllowed },
    include: {
      items: {
        include: {
          dish: {
            include: { restaurant: true },
          },
        },
      },
    },
  });

  return formatTrackedOrder(updated);
}

export async function cancelOrderForUser(user: SafetyUser, orderId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId: user.id,
      },
    });

    if (!order) {
      throw new CommerceError("Order not found", 404, "ORDER_NOT_FOUND");
    }

    if (!["PLACED", "ACCEPTED"].includes(order.status)) {
      throw new CommerceError(
        "This order can no longer be cancelled",
        400,
        "ORDER_CANNOT_BE_CANCELLED"
      );
    }

    return tx.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED" },
    });
  });

  return {
    orderId: result.id,
    status: result.status,
  };
}
