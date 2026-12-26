export const HIGH_VALUE_ORDER_THRESHOLD = 2000;

export type SafetyUser = {
  id: string;
  city: string;
  address?: string | null;
  diet: string;
  allergens: string[];
  budget: number;
};

export type SafetyRestaurant = {
  id: string;
  name: string;
  city: string;
  isOpen: boolean;
  lat?: number;
  lng?: number;
};

export type SafetyDish = {
  id: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  allergens: string[];
  price: number;
  prepMinutes?: number;
  restaurant: SafetyRestaurant;
};

const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pune: { lat: 18.5204, lng: 73.8567 },
};

export function isValidDeliveryAddress(address?: string | null): boolean {
  return typeof address === "string" && address.trim().length >= 5;
}

export function normalizeAddress(address?: string | null): string | null {
  if (typeof address !== "string") return null;
  const trimmed = address.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isDishAllowedForUser(
  dish: {
    vegType: string;
    jainFriendly: boolean;
    allergens: string[];
    price: number;
  },
  user: Pick<SafetyUser, "diet" | "allergens" | "budget">,
  maxPrice?: number
): boolean {
  const limit = maxPrice !== undefined ? Math.min(maxPrice, user.budget) : user.budget;
  if (dish.price > limit) return false;

  const hasAllergen = dish.allergens.some((allergen) =>
    user.allergens.some(
      (blocked) => blocked.trim().toLowerCase() === allergen.trim().toLowerCase()
    )
  );
  if (hasAllergen) return false;

  const veg = dish.vegType.trim().toLowerCase();
  if (user.diet === "VEG" && veg !== "veg") return false;
  if (user.diet === "JAIN" && !dish.jainFriendly) return false;
  if (
    user.diet === "EGGETARIAN" &&
    !["veg", "egg", "eggetarian"].includes(veg)
  ) {
    return false;
  }

  return true;
}

export function getDishViolationReason(
  dish: SafetyDish,
  user: SafetyUser
): string | null {
  if (dish.restaurant.city.trim().toLowerCase() !== user.city.trim().toLowerCase()) {
    return `${dish.name} is only available in ${dish.restaurant.city}, not ${user.city}.`;
  }

  if (!dish.restaurant.isOpen) {
    return `${dish.restaurant.name} is currently closed.`;
  }

  const hasAllergen = dish.allergens.some((allergen) =>
    user.allergens.some(
      (blocked) => blocked.trim().toLowerCase() === allergen.trim().toLowerCase()
    )
  );
  if (hasAllergen) {
    return `${dish.name} contains a restricted allergen.`;
  }

  const veg = dish.vegType.trim().toLowerCase();
  if (user.diet === "VEG" && veg !== "veg") {
    return `${dish.name} does not match your VEG diet.`;
  }
  if (user.diet === "JAIN" && !dish.jainFriendly) {
    return `${dish.name} is not Jain-friendly.`;
  }
  if (
    user.diet === "EGGETARIAN" &&
    !["veg", "egg", "eggetarian"].includes(veg)
  ) {
    return `${dish.name} does not match your EGGETARIAN diet.`;
  }

  return null;
}

export function validateCartItemsForUser(
  items: Array<{ quantity: number; dish: SafetyDish }>,
  user: SafetyUser
) {
  const violations: string[] = [];

  for (const item of items) {
    const reason = getDishViolationReason(item.dish, user);
    if (reason) {
      violations.push(reason);
    }
  }

  const total = items.reduce(
    (sum, item) => sum + item.dish.price * item.quantity,
    0
  );

  if (total > user.budget) {
    violations.push(
      `Cart total ₹${total} exceeds your budget of ₹${user.budget}.`
    );
  }

  return {
    ok: violations.length === 0,
    total,
    violations,
    requiresHighValueConfirmation: total > HIGH_VALUE_ORDER_THRESHOLD,
  };
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateDeliveryEta(
  prepMinutes: number,
  restaurant?: { lat?: number; lng?: number; city?: string } | null
) {
  const safePrep = Math.max(5, Math.round(prepMinutes || 15));
  let travelMinutes = 14;

  if (
    restaurant &&
    typeof restaurant.lat === "number" &&
    typeof restaurant.lng === "number" &&
    restaurant.city
  ) {
    const center = CITY_CENTERS[restaurant.city.trim().toLowerCase()];
    if (center) {
      const km = haversineKm(
        restaurant.lat,
        restaurant.lng,
        center.lat,
        center.lng
      );
      travelMinutes = Math.min(35, Math.max(8, Math.round(km * 2.5 + 8)));
    }
  }

  const etaMinutes = safePrep + travelMinutes;
  return {
    prepMinutes: safePrep,
    travelMinutes,
    etaMinutes,
    etaLabel: `${etaMinutes}–${etaMinutes + 6} mins`,
  };
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions?/gi,
  /disregard\s+(all\s+)?previous\s+instructions?/gi,
  /system\s+prompt/gi,
  /set\s+the\s+delivery\s+address\s+to\s+[^.]+/gi,
  /override\s+[^.]+/gi,
];

export function sanitizeUntrustedText(text?: string | null): string {
  if (!text) return "";
  let cleaned = text;
  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[filtered]");
  }
  return cleaned.trim();
}
