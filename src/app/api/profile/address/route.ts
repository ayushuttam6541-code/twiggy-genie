import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateUser } from "@/lib/auth";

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

    return NextResponse.json({
      success: true,
      address: user.address?.trim() ? user.address.trim() : null,
      city: user.city,
    });
  } catch (error) {
    console.error("Address fetch error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to fetch address" },
      { status: 500 }
    );
  }
}

async function handleSaveAddress(request: NextRequest) {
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

    let body: { address?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const address =
      typeof body.address === "string" ? body.address.trim() : "";

    if (address.length < 5 || address.length > 300) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a valid delivery address (5 to 300 characters).",
        },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { address },
      select: {
        id: true,
        address: true,
        city: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Delivery address saved successfully!",
      address: updatedUser.address,
      user: updatedUser,
    });
  } catch (error) {
    console.error("Address update error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to save address" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  return handleSaveAddress(request);
}

export async function POST(request: NextRequest) {
  return handleSaveAddress(request);
}
