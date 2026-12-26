import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import {
  issueBearerToken,
  normalizeAllergens,
  normalizeDiet,
} from "@/lib/user-account";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const city = typeof body.city === "string" ? body.city.trim() : "";
  const address = typeof body.address === "string" ? body.address.trim() : "";
  const diet = normalizeDiet(body.diet ?? "veg");
  const allergens = normalizeAllergens(body.allergens);
  const budget = body.budget === undefined ? 500 : Number(body.budget);

  if (
    !name ||
    !email ||
    !email.includes("@") ||
    password.length < 6 ||
    !city ||
    !diet ||
    !allergens ||
    !Number.isFinite(budget) ||
    budget <= 0
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Name, valid email, password (min 6 chars), city, valid diet, and positive budget are required.",
      },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashPassword(password),
        address,
        city,
        diet,
        allergens,
        budget: Math.round(budget),
      },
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

    const token = await issueBearerToken(user.id);

    return NextResponse.json(
      {
        success: true,
        token,
        tokenType: "Bearer",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { success: false, error: "Unable to create account" },
      { status: 500 }
    );
  }
}
