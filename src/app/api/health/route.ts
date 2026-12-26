import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [restaurants, dishes] = await Promise.all([
      prisma.restaurant.count(),
      prisma.dish.count(),
    ]);

    return NextResponse.json({
      success: true,
      message: "Twiggy Genie backend is connected!",
      database: "connected",
      data: {
        restaurants,
        dishes,
      },
    });
  } catch (error) {
    console.error("Health API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Database connection failed",
      },
      { status: 500 }
    );
  }
}