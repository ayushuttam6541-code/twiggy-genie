import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticateUser } from "@/lib/auth";
import { normalizeAllergens, normalizeDiet } from "@/lib/user-account";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateUser(request.headers.get("authorization"));
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        address: user.address?.trim() ? user.address.trim() : null,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget,
      },
    });
  } catch (error) {
    console.error("Get profile error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateUser(request.headers.get("authorization"));
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const updates: {
      name?: string;
      address?: string;
      city?: string;
      diet?: "VEG" | "NONVEG" | "JAIN" | "EGGETARIAN";
      allergens?: string[];
      budget?: number;
    } = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return NextResponse.json(
          { success: false, error: "Invalid name" },
          { status: 400 }
        );
      }
      updates.name = body.name.trim();
    }

    if (body.address !== undefined) {
      const addr = typeof body.address === "string" ? body.address.trim() : "";
      if (addr.length < 5 || addr.length > 300) {
        return NextResponse.json(
          {
            success: false,
            error: "Delivery address must be between 5 and 300 characters.",
          },
          { status: 400 }
        );
      }
      updates.address = addr;
    }

    if (body.city !== undefined) {
      if (typeof body.city !== "string" || !body.city.trim()) {
        return NextResponse.json(
          { success: false, error: "Invalid city" },
          { status: 400 }
        );
      }
      updates.city = body.city.trim();
    }

    if (body.diet !== undefined) {
      const diet = normalizeDiet(body.diet);
      if (!diet) {
        return NextResponse.json(
          { success: false, error: "Invalid diet" },
          { status: 400 }
        );
      }
      updates.diet = diet;
    }

    if (body.allergens !== undefined) {
      const allergens = normalizeAllergens(body.allergens);
      if (!allergens) {
        return NextResponse.json(
          { success: false, error: "Invalid allergens list" },
          { status: 400 }
        );
      }
      updates.allergens = allergens;
    }

    if (body.budget !== undefined) {
      const budget = Number(body.budget);
      if (!Number.isFinite(budget) || budget <= 0) {
        return NextResponse.json(
          { success: false, error: "Budget must be a positive number" },
          { status: 400 }
        );
      }
      updates.budget = Math.round(budget);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updates,
      select: {
        id: true,
        name: true,
        email: true,
        address: true,
        city: true,
        diet: true,
        allergens: true,
        budget: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated",
      user: updated,
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to update profile" },
      { status: 500 }
    );
  }
}
