import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import {
  addToCartForUser,
  clearCartForUser,
  CommerceError,
  getCartForUser,
  updateCartItemForUser,
} from "@/lib/commerce";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const cart = await getCartForUser(user);

    return NextResponse.json({
      success: true,
      ...cart,
    });
  } catch (error) {
    console.error("Cart error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to fetch cart" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    let body: { dishId?: unknown; quantity?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const dishId = typeof body.dishId === "string" ? body.dishId : "";
    const quantity = body.quantity === undefined ? 1 : Number(body.quantity);

    const added = await addToCartForUser(user, dishId, quantity);

    return NextResponse.json({
      success: true,
      message: "Dish added to cart",
      ...added,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message, ...error.details },
        { status: error.status }
      );
    }

    console.error("Add to cart error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to add dish to cart" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    let body: { dishId?: unknown; quantity?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const dishId = typeof body.dishId === "string" ? body.dishId : "";
    const quantity =
      typeof body.quantity === "number" ? body.quantity : Number.NaN;

    const updated = await updateCartItemForUser(user, dishId, quantity);

    return NextResponse.json({
      success: true,
      message: updated.removed ? "Item removed from cart" : "Cart updated",
      ...updated,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message, ...error.details },
        { status: error.status }
      );
    }

    console.error("Update cart error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to update cart" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const dishId = request.nextUrl.searchParams.get("dishId");
    await clearCartForUser(user, dishId);

    return NextResponse.json({
      success: true,
      message: dishId ? "Item removed from cart" : "Cart cleared",
    });
  } catch (error) {
    console.error("Delete cart error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to clear cart" },
      { status: 500 }
    );
  }
}
