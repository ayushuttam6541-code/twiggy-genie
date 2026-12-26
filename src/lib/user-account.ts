import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const DIET_MAP = {
  veg: "VEG",
  jain: "JAIN",
  eggetarian: "EGGETARIAN",
  nonveg: "NONVEG",
} as const;

export type NormalizedDiet = (typeof DIET_MAP)[keyof typeof DIET_MAP];

export function normalizeDiet(value: unknown): NormalizedDiet | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  if (key in DIET_MAP) {
    return DIET_MAP[key as keyof typeof DIET_MAP];
  }
  return null;
}

export function normalizeAllergens(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  if (!value.every((item) => typeof item === "string")) return null;
  return Array.from(
    new Set(value.map((s) => s.trim().toLowerCase()).filter(Boolean))
  );
}

export async function issueBearerToken(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  await prisma.apiToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  return token;
}
