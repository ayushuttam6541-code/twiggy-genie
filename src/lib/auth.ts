import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";

export async function authenticateUser(
  authorization: string | null
) {
  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    return null;
  }

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const apiToken = await prisma.apiToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!apiToken || apiToken.expiresAt <= new Date()) {
    return null;
  }

  return apiToken.user;
}