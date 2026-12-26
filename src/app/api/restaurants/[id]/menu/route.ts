import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { CommerceError, getRestaurantMenuForUser } from "@/lib/commerce";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

    const { id } = await context.params;
    const data = await getRestaurantMenuForUser(user, id, {
      includeClosed: false,
    });

    return NextResponse.json({
      success: true,
      restaurant: data.restaurant,
      count: data.dishes.length,
      dishes: data.dishes,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Menu API error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to fetch menu" },
      { status: 500 }
    );
  }
}
