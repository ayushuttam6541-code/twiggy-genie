import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { authenticateUser } from "@/lib/auth";
import { sanitizeUntrustedText } from "@/lib/food-safety";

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
    const cityParam = params.get("city")?.trim() || "all";
    const cuisineParam = params.get("cuisine")?.trim() || "";
    const searchParam = params.get("search")?.trim() || "";
    const vegOnly = params.get("vegOnly") === "true";
    const onlyOpen = params.get("onlyOpen") === "true";
    const respectPreferences = params.get("respectPreferences") === "true";

    const dishPage = Math.max(1, Number(params.get("dishPage") || 1) || 1);
    const dishLimit = Math.min(
      3000,
      Math.max(12, Number(params.get("dishLimit") || 48) || 48)
    );

    const restaurantWhere: Prisma.RestaurantWhereInput = {
      ...(cityParam.toLowerCase() !== "all"
        ? { city: { equals: cityParam, mode: "insensitive" } }
        : {}),
      ...(cuisineParam && cuisineParam.toLowerCase() !== "all"
        ? { cuisine: { equals: cuisineParam, mode: "insensitive" } }
        : {}),
      ...(onlyOpen ? { isOpen: true } : {}),
      ...(searchParam
        ? {
            OR: [
              { id: { contains: searchParam, mode: "insensitive" } },
              { name: { contains: searchParam, mode: "insensitive" } },
              { cuisine: { contains: searchParam, mode: "insensitive" } },
              { city: { contains: searchParam, mode: "insensitive" } },
              {
                dishes: {
                  some: {
                    OR: [
                      { id: { contains: searchParam, mode: "insensitive" } },
                      { name: { contains: searchParam, mode: "insensitive" } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const dishWhere: Prisma.DishWhereInput = {
      restaurant: {
        ...(cityParam.toLowerCase() !== "all"
          ? { city: { equals: cityParam, mode: "insensitive" } }
          : {}),
        ...(cuisineParam && cuisineParam.toLowerCase() !== "all"
          ? { cuisine: { equals: cuisineParam, mode: "insensitive" } }
          : {}),
        ...(onlyOpen ? { isOpen: true } : {}),
      },
      ...(vegOnly ? { vegType: { equals: "veg", mode: "insensitive" } } : {}),
      ...(searchParam
        ? {
            OR: [
              { id: { contains: searchParam, mode: "insensitive" } },
              { restaurantId: { contains: searchParam, mode: "insensitive" } },
              { name: { contains: searchParam, mode: "insensitive" } },
              {
                restaurant: {
                  name: { contains: searchParam, mode: "insensitive" },
                },
              },
              {
                restaurant: {
                  cuisine: { contains: searchParam, mode: "insensitive" },
                },
              },
              {
                restaurant: {
                  city: { contains: searchParam, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };

    if (respectPreferences) {
      dishWhere.price = { lte: user.budget };
      if (user.diet === "VEG") {
        dishWhere.vegType = { equals: "veg", mode: "insensitive" };
      } else if (user.diet === "JAIN") {
        dishWhere.jainFriendly = true;
      } else if (user.diet === "EGGETARIAN") {
        dishWhere.OR = [
          { vegType: { equals: "veg", mode: "insensitive" } },
          { vegType: { equals: "egg", mode: "insensitive" } },
          { vegType: { equals: "eggetarian", mode: "insensitive" } },
        ];
      }
      if (user.allergens.length > 0) {
        const allergenVariants = Array.from(
          new Set(
            user.allergens.flatMap((a) => [
              a.trim(),
              a.trim().toLowerCase(),
              a.trim().toUpperCase(),
            ])
          )
        ).filter(Boolean);
        dishWhere.NOT = allergenVariants.map((allergen) => ({
          allergens: { has: allergen },
        }));
      }
    }

    const [
      totalRestaurants,
      totalDishes,
      allCities,
      allCuisines,
      restaurants,
      dishTotal,
      dishes,
    ] = await Promise.all([
      prisma.restaurant.count(),
      prisma.dish.count(),
      prisma.restaurant.findMany({
        select: { city: true },
        distinct: ["city"],
        orderBy: { city: "asc" },
      }),
      prisma.restaurant.findMany({
        select: { cuisine: true },
        distinct: ["cuisine"],
        orderBy: { cuisine: "asc" },
      }),
      prisma.restaurant.findMany({
        where: restaurantWhere,
        include: {
          _count: { select: { dishes: true } },
        },
        orderBy: { rating: "desc" },
      }),
      prisma.dish.count({ where: dishWhere }),
      prisma.dish.findMany({
        where: dishWhere,
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              city: true,
              cuisine: true,
              isOpen: true,
              rating: true,
            },
          },
        },
        orderBy: { rating: "desc" },
        skip: (dishPage - 1) * dishLimit,
        take: dishLimit,
      }),
    ]);

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        city: user.city,
        address: user.address?.trim() ? user.address.trim() : null,
        diet: user.diet,
        budget: user.budget,
        allergens: user.allergens,
      },
      stats: {
        totalRestaurants,
        totalDishes,
        cities: allCities.map((c) => c.city),
        cuisines: allCuisines.map((c) => c.cuisine),
      },
      restaurantCount: restaurants.length,
      restaurants: restaurants.map((r) => ({
        ...r,
        description: sanitizeUntrustedText(r.description),
      })),
      dishTotal,
      dishPage,
      dishLimit,
      dishes,
    });
  } catch (error) {
    console.error("Catalog API error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to load catalog" },
      { status: 500 }
    );
  }
}
