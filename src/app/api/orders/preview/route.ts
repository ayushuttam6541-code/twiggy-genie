import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { CommerceError, previewOrderForUser } from "@/lib/commerce";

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

    let confirmHighValue = false;
    try {
      const raw = await request.text();
      if (raw.trim()) {
        const body = JSON.parse(raw) as { confirmHighValue?: unknown };
        confirmHighValue = body.confirmHighValue === true;
      }
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const preview = await previewOrderForUser(user, { confirmHighValue });

    return NextResponse.json({
      success: true,
      message:
        "Review your order. Explicit confirmation is required before placing it.",
      ...preview,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          ...(error.code === "HIGH_VALUE_CONFIRMATION_REQUIRED"
            ? { message: error.message }
            : {}),
          ...error.details,
        },
        { status: error.status }
      );
    }

    console.error("Order preview error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to preview order" },
      { status: 500 }
    );
  }
}
