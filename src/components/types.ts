export type UserProfile = {
  id: string;
  name: string;
  city: string;
  address?: string | null;
  diet: string;
  budget: number;
  allergens: string[];
};

export type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  isOpen: boolean;
  openHours?: string;
  priceBand?: number;
  etaLabel?: string;
  description?: string;
  _count?: { dishes: number };
};

export type Dish = {
  id: string;
  name: string;
  price: number;
  vegType: string;
  spiceLevel?: number;
  prepMinutes?: number;
  rating?: number;
  allergens?: string[];
  jainFriendly?: boolean;
  restaurant?: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: number;
  };
};

export type CartItem = {
  dishId: string;
  dishName: string;
  restaurantName?: string;
  price: number;
  quantity: number;
};

export type CatalogStats = {
  totalRestaurants: number;
  totalDishes: number;
  cities: string[];
  cuisines: string[];
};

export type OrderPreview = {
  confirmationId: string;
  total: number;
  expiresInMinutes: number;
  etaLabel?: string;
  deliveryAddress?: string | null;
  items?: Array<{
    dish: string;
    restaurant: string;
    quantity: number;
    subtotal: number;
  }>;
};

export type TrackedOrder = {
  id: string;
  status: string;
  label?: string;
  message?: string;
  total: number;
  etaMinutes?: number;
  etaLabel?: string;
  isSimulated?: boolean;
  createdAt?: string;
  lifecycle?: {
    currentStep: number;
    totalSteps: number;
    steps: Array<{
      step: number;
      status: string;
      title: string;
      description: string;
      completed: boolean;
      active: boolean;
    }>;
  };
  items?: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
};

export type ToolTraceItem = {
  tool: string;
  args: Record<string, unknown>;
  status: "ok" | "error";
  durationMs: number;
  summary: string;
};

export type SuggestedChatDish = {
  id: string;
  name: string;
  price: number;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  prepMinutes: number;
  rating: number;
  allergens: string[];
  restaurantId: string;
  restaurantName: string;
  cuisine: string;
};

export type ChatUiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  traces?: ToolTraceItem[];
  suggestedDishes?: SuggestedChatDish[];
  preview?: OrderPreview;
  provider?: {
    configured: boolean;
    provider: string;
    model: string;
    latencyMs: number;
  };
};
