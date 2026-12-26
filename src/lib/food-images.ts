const CUISINE_IMAGES: Record<string, string> = {
  "south indian": "/images/south-indian.jpg",
  "north indian": "/images/north-indian.jpg",
  biryani: "/images/biryani.svg",
  chinese: "/images/chinese.jpg",
  "street food": "/images/street-food.jpg",
  healthy: "/images/healthy.jpg",
  desserts: "/images/desserts.svg",
  seafood: "/images/seafood.jpg",
};

const DISH_KEYWORDS: Array<{ keywords: string[]; image: string }> = [
  {
    keywords: ["biryani"],
    image: "/images/biryani.svg",
  },
  {
    keywords: ["dosa", "idli", "vada", "upma", "lemon rice", "chettinad", "coastal"],
    image: "/images/south-indian.jpg",
  },
  {
    keywords: ["noodles", "manchurian", "fried rice", "kung pao", "chilli paneer", "schezwan"],
    image: "/images/chinese.jpg",
  },
  {
    keywords: ["chaat", "puri", "pav", "dabeli", "chole bhature", "kathi roll", "samosa"],
    image: "/images/street-food.jpg",
  },
  {
    keywords: ["salad", "quinoa", "khichdi", "bowl", "sprouts"],
    image: "/images/healthy.jpg",
  },
  {
    keywords: ["gulab jamun", "rasmalai", "brownie", "custard", "chikki", "dessert"],
    image: "/images/desserts.svg",
  },
  {
    keywords: ["prawn", "fish", "crab", "seafood"],
    image: "/images/seafood.jpg",
  },
  {
    keywords: ["paneer", "butter chicken", "dal makhani", "rogan josh", "paratha", "jeera rice", "thali"],
    image: "/images/north-indian.jpg",
  },
];

export function getCuisineImage(cuisine?: string | null): string {
  if (!cuisine) return "/images/north-indian.jpg";
  return CUISINE_IMAGES[cuisine.trim().toLowerCase()] ?? "/images/north-indian.jpg";
}

export function getDishImage(dishName: string, cuisine?: string | null): string {
  const normalized = dishName.toLowerCase();
  for (const entry of DISH_KEYWORDS) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return entry.image;
    }
  }
  return getCuisineImage(cuisine);
}
