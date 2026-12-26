import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import {
  advanceOrderForUser,
  CommerceError,
  trackOrderForUser,
} from "@/lib/commerce";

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
    const order = await trackOrderForUser(user, id);

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Order tracking error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to track order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    let requestedStatus: string | null = null;
    try {
      const raw = await request.text();
      if (raw.trim()) {
        const body = JSON.parse(raw) as { status?: unknown };
        if (typeof body.status === "string") {
          requestedStatus = body.status;
        }
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const order = await advanceOrderForUser(user, id, requestedStatus);

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Order lifecycle update error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to update order status" },
      { status: 500 }
    );
  }
}
