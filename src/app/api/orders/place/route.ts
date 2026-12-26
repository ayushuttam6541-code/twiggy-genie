import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { CommerceError, placeOrderForUser } from "@/lib/commerce";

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

    let body: { confirmationId?: unknown; confirmHighValue?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid or empty JSON body" },
        { status: 400 }
      );
    }

    const confirmationId =
      typeof body.confirmationId === "string" ? body.confirmationId : "";
    const confirmHighValue = body.confirmHighValue === true;

    const placed = await placeOrderForUser(user, confirmationId, {
      confirmHighValue,
    });

    return NextResponse.json({
      success: true,
      message: "Order placed successfully!",
      ...placed,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message, ...error.details },
        { status: error.status }
      );
    }

    console.error("Place order error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to place order" },
      { status: 500 }
    );
  }
}
