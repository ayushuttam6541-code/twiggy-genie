
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";

const prisma = new PrismaClient();

type RestaurantRow = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open?: boolean;
  price_band: number;
};

type DishRow = {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens?: string[];
  price: number;
  prep_minutes: number;
  rating: number;
};

function readJson<T>(filename: string): T[] {
  const filePath = path.join(process.cwd(), "data", filename);

  if (!fs.existsSync(filePath)) {
    throw new Error(`Dataset file missing: ${filePath}`);
  }

  const content: unknown = JSON.parse(
    fs.readFileSync(filePath, "utf-8")
  );

  if (Array.isArray(content)) {
    return content as T[];
  }

  // Also support an object containing an array.
  if (content && typeof content === "object") {
    const array = Object.values(content).find(
      (value) => Array.isArray(value)
    );

    if (Array.isArray(array)) {
      return array as T[];
    }
  }

  throw new Error(`${filename} does not contain an array`);
}

async function main() {
  console.log("Starting Twiggy Genie dataset import...");

  const restaurants = readJson<RestaurantRow>("restaurants.json");
  const dishes = readJson<DishRow>("dishes.json");

  console.log(`Restaurants found: ${restaurants.length}`);
  console.log(`Dishes found: ${dishes.length}`);

  // Validate restaurant references before importing.
  const restaurantIds = new Set(
    restaurants.map((r) => r.id)
  );

  const invalidDishes = dishes.filter(
    (d) => !restaurantIds.has(d.restaurant_id)
  );

  if (invalidDishes.length > 0) {
    throw new Error(
      `${invalidDishes.length} dishes have unknown restaurant IDs`
    );
  }

  // Import restaurants.
  const restaurantResult = await prisma.restaurant.createMany({
    data: restaurants.map((r) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: r.description,
      lat: r.lat,
      lng: r.lng,
      rating: r.rating,
      openHours: r.open_hours,
      isOpen: r.is_open ?? true,
      priceBand: r.price_band,
    })),
    skipDuplicates: true,
  });

  console.log(
    `Restaurants inserted: ${restaurantResult.count}`
  );

  // Import dishes.
  const dishResult = await prisma.dish.createMany({
    data: dishes.map((d) => ({
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: d.allergens ?? [],
      price: d.price,
      prepMinutes: d.prep_minutes,
      rating: d.rating,
    })),
    skipDuplicates: true,
  });

  console.log(`Dishes inserted: ${dishResult.count}`);

  // Verify database counts.
  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  console.log("\nDatabase verification:");
  console.log(`Total restaurants: ${restaurantCount}`);
  console.log(`Total dishes: ${dishCount}`);

  console.log("\nDataset import completed!");
}

main()
  .catch((error) => {
    console.error("\nImport failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
