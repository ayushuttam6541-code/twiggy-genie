import { NextRequest, NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { CommerceError, searchRestaurantsForUser } from "@/lib/commerce";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateUser(
      request.headers.get("authorization")
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Valid Bearer token required." },
        { status: 401 }
      );
    }

    const params = request.nextUrl.searchParams;
    const query = params.get("q") ?? params.get("search") ?? undefined;
    const cuisine = params.get("cuisine") ?? undefined;
    const minRating = params.has("minRating")
      ? Number(params.get("minRating"))
      : 0;
    const maxPrice = params.has("maxPrice")
      ? Number(params.get("maxPrice"))
      : user.budget;
    const vegOnly = params.get("vegOnly") === "true";

    const restaurants = await searchRestaurantsForUser(user, {
      query,
      cuisine,
      minRating,
      maxPrice,
      vegOnly,
    });

    return NextResponse.json({
      success: true,
      count: restaurants.length,
      restaurants,
    });
  } catch (error) {
    if (error instanceof CommerceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status }
      );
    }

    console.error("Restaurant search error:", error);

    return NextResponse.json(
      { success: false, error: "Restaurant search failed" },
      { status: 500 }
    );
  }
}
