import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { cancelOrderForUser, CommerceError } from "@/lib/commerce";

export async function POST(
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
    const cancelled = await cancelOrderForUser(user, id);

    return NextResponse.json({
      success: true,
      message: "Order cancelled successfully",
      ...cancelled,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Cancel order error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to cancel order" },
      { status: 500 }
    );
  }
}
