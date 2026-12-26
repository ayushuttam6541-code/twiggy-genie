import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { listOrdersForUser } from "@/lib/commerce";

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

    const orders = await listOrdersForUser(user);

    return NextResponse.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("List orders error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to fetch orders" },
      { status: 500 }
    );
  }
}
