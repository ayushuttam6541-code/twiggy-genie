"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Search,
  Star,
  Plus,
  Clock,
  Utensils,
  Flame,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  SlidersHorizontal,
  MapPin,
} from "lucide-react";
import { getCuisineImage, getDishImage } from "@/lib/food-images";
import {
  CartItem,
  CatalogStats,
  Dish,
  OrderPreview,
  Restaurant,
  TrackedOrder,
  UserProfile,
} from "@/components/types";
import { CatalogSkeleton, MenuSkeleton } from "@/components/Skeletons";
import { TokenGate } from "@/components/TokenGate";
import { Header } from "@/components/Header";
import { MobileMenuDrawer } from "@/components/MobileMenuDrawer";
import { AddressModal } from "@/components/AddressModal";
import { CartDrawer } from "@/components/CartDrawer";
import { OrderTrackingModal } from "@/components/OrderTrackingModal";
import { GenieChatDrawer } from "@/components/GenieChatDrawer";

type CartApiItem = {
  dishId: string;
  dishName?: string;
  price?: number;
  quantity: number;
  dish?: {
    name?: string;
    price?: number;
    restaurant?: {
      name?: string;
    };
  };
};

const TOKEN_EVENT = "twiggy-token-change";

function subscribeToken(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(TOKEN_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(TOKEN_EVENT, callback);
  };
}

function getTokenSnapshot() {
  return localStorage.getItem("twiggy_token") ?? "";
}

function getServerTokenSnapshot() {
  return "";
}

function saveToken(value: string) {
  if (value) {
    localStorage.setItem("twiggy_token", value);
  } else {
    localStorage.removeItem("twiggy_token");
  }
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

export default function Home() {
  const token = useSyncExternalStore(
    subscribeToken,
    getTokenSnapshot,
    getServerTokenSnapshot
  );

  const [authLoading, setAuthLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [addressInput, setAddressInput] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);

  const [stats, setStats] = useState<CatalogStats | null>(null);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [dishTotal, setDishTotal] = useState(0);
  const [dishPage, setDishPage] = useState(1);
  const [dishLimit, setDishLimit] = useState(48);

  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [menuDishes, setMenuDishes] = useState<Dish[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [category, setCategory] = useState("All");
  const [viewMode, setViewMode] = useState<"all" | "dishes" | "restaurants">(
    "all"
  );
  const [respectPrefs, setRespectPrefs] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const [showCart, setShowCart] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [highValueRequired, setHighValueRequired] = useState(false);
  const [orderResult, setOrderResult] = useState("");

  const [showTrackModal, setShowTrackModal] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [orderStatus, setOrderStatus] = useState<TrackedOrder | null>(null);
  const [orderHistory, setOrderHistory] = useState<TrackedOrder[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  const request = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const response = await fetch(path, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });
      const data = await response.json();
      if (response.status === 401) {
        saveToken("");
      }
      if (!response.ok) {
        const err = new Error(
          data.error || data.message || "Request failed"
        ) as Error & { status?: number; requiresAdditionalConfirmation?: boolean };
        err.status = response.status;
        err.requiresAdditionalConfirmation =
          data.requiresAdditionalConfirmation === true;
        throw err;
      }
      return data;
    },
    [token]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadCart = useCallback(async () => {
    if (!token) return;
    try {
      const data = await request("/api/cart");
      const items: CartApiItem[] = data.items || [];
      setCart(
        items.map((item) => ({
          dishId: item.dishId,
          dishName: item.dish?.name || item.dishName || "Dish",
          restaurantName: item.dish?.restaurant?.name,
          price: item.dish?.price ?? item.price ?? 0,
          quantity: item.quantity,
        }))
      );
    } catch {
      setMessageType("error");
      setMessage("Could not load cart");
    }
  }, [token, request]);

  const loadOrderHistory = useCallback(async () => {
    if (!token) return;
    setLoadingHistory(true);
    try {
      const data = await request("/api/orders");
      setOrderHistory(data.orders || []);
    } catch {
      // Keep previous list if transient error occurs
    } finally {
      setLoadingHistory(false);
    }
  }, [token, request]);

  const refreshAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const query = new URLSearchParams({
        city: cityFilter,
        cuisine: category,
        search: debouncedSearch,
        dishPage: String(dishPage),
        dishLimit: String(dishLimit),
        respectPreferences: String(respectPrefs),
      });
      const [catalogData, cartData] = await Promise.all([
        request(`/api/catalog?${query.toString()}`),
        request("/api/cart"),
      ]);
      setUserProfile(catalogData.user || null);
      setAddressInput(catalogData.user?.address || "");
      setStats(catalogData.stats || null);
      setRestaurants(catalogData.restaurants || []);
      setDishes(catalogData.dishes || []);
      setDishTotal(catalogData.dishTotal || 0);
      const items: CartApiItem[] = cartData.items || [];
      setCart(
        items.map((item) => ({
          dishId: item.dishId,
          dishName: item.dish?.name || item.dishName || "Dish",
          restaurantName: item.dish?.restaurant?.name,
          price: item.dish?.price ?? item.price ?? 0,
          quantity: item.quantity,
        }))
      );
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to load catalog"
      );
    } finally {
      setLoading(false);
    }
  }, [
    token,
    cityFilter,
    category,
    debouncedSearch,
    dishPage,
    dishLimit,
    respectPrefs,
    request,
  ]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    async function loadInitial() {
      setLoading(true);
      try {
        const query = new URLSearchParams({
          city: cityFilter,
          cuisine: category,
          search: debouncedSearch,
          dishPage: String(dishPage),
          dishLimit: String(dishLimit),
          respectPreferences: String(respectPrefs),
        });

        const [catalogRes, cartRes] = await Promise.all([
          fetch(`/api/catalog?${query.toString()}`, {
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch("/api/cart", {
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }),
        ]);

        const [catalogData, cartData] = await Promise.all([
          catalogRes.json(),
          cartRes.json(),
        ]);

        if (catalogRes.status === 401 || cartRes.status === 401) {
          saveToken("");
          throw new Error(
            "Your saved session token expired or is invalid. Please log in or generate a new token."
          );
        }

        if (!catalogRes.ok) {
          throw new Error(catalogData.error || "Unable to load catalog");
        }

        if (controller.signal.aborted) return;
        setUserProfile(catalogData.user || null);
        setAddressInput(catalogData.user?.address || "");
        setStats(catalogData.stats || null);
        setRestaurants(catalogData.restaurants || []);
        setDishes(catalogData.dishes || []);
        setDishTotal(catalogData.dishTotal || 0);
        const items: CartApiItem[] = cartData.items || [];
        setCart(
          items.map((item) => ({
            dishId: item.dishId,
            dishName: item.dish?.name || item.dishName || "Dish",
            restaurantName: item.dish?.restaurant?.name,
            price: item.dish?.price ?? item.price ?? 0,
            quantity: item.quantity,
          }))
        );
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!controller.signal.aborted) {
          setMessageType("error");
          setMessage(
            error instanceof Error ? error.message : "Unable to load catalog"
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadInitial();
    return () => {
      controller.abort();
    };
  }, [token, cityFilter, category, debouncedSearch, dishPage, dishLimit, respectPrefs]);

  async function openRestaurant(restaurant: Restaurant) {
    setSelected(restaurant);
    setLoading(true);
    setMessage("");
    try {
      const data = await request(`/api/restaurants/${restaurant.id}/menu`);
      setMenuDishes(data.dishes || []);
    } catch (error) {
      setMenuDishes([]);
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to load menu"
      );
    } finally {
      setLoading(false);
    }
  }

  async function addToCartById(dishId: string, dishName: string) {
    setMessage("");
    setAddingDishId(dishId);
    try {
      await request("/api/cart", {
        method: "POST",
        body: JSON.stringify({ dishId, quantity: 1 }),
      });
      setMessageType("success");
      setMessage(`${dishName} added to cart!`);
      setPreview(null);
      setHighValueRequired(false);
      await loadCart();
    } catch (error) {
      setMessageType("error");
      setMessage(error instanceof Error ? error.message : "Could not add dish");
    } finally {
      setAddingDishId(null);
    }
  }

  async function updateCartQuantity(dishId: string, quantity: number) {
    try {
      await request("/api/cart", {
        method: "PATCH",
        body: JSON.stringify({ dishId, quantity }),
      });
      setPreview(null);
      setHighValueRequired(false);
      await loadCart();
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Could not update cart"
      );
    }
  }

  async function clearCart() {
    try {
      await request("/api/cart", { method: "DELETE" });
      setPreview(null);
      setHighValueRequired(false);
      setOrderResult("");
      await loadCart();
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Could not clear cart"
      );
    }
  }

  async function handlePreviewOrder(confirmHighValue = false) {
    setOrderResult("");
    setHighValueRequired(false);
    try {
      const data = await request("/api/orders/preview", {
        method: "POST",
        body: JSON.stringify({ confirmHighValue }),
      });
      setPreview({
        confirmationId: data.confirmationId,
        total: data.total,
        expiresInMinutes: data.expiresInMinutes,
        etaLabel: data.etaLabel,
        deliveryAddress: data.deliveryAddress,
        items: data.items,
      });
    } catch (error) {
      const err = error as Error & { requiresAdditionalConfirmation?: boolean };
      if (err.requiresAdditionalConfirmation) {
        setHighValueRequired(true);
      } else {
        setMessageType("error");
        setMessage(err.message || "Unable to preview order");
      }
    }
  }

  async function handlePlaceOrder(confirmHighValue = false) {
    if (!preview) return;
    try {
      const data = await request("/api/orders/place", {
        method: "POST",
        body: JSON.stringify({
          confirmationId: preview.confirmationId,
          confirmHighValue,
        }),
      });
      setPreview(null);
      setHighValueRequired(false);
      setOrderId(data.orderId || "");
      setOrderResult(
        `Order placed! ID: ${data.orderId} (₹${data.total}) · ETA: ${
          data.etaLabel || "25–30 mins"
        }`
      );
      await Promise.all([loadCart(), loadOrderHistory()]);
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to place order"
      );
    }
  }

  async function saveAddress() {
    const trimmed = addressInput.trim();
    if (trimmed.length < 5) {
      setMessageType("error");
      setMessage(
        "Please enter a valid delivery address (at least 5 characters)."
      );
      return;
    }
    setSavingAddress(true);
    try {
      const data = await request("/api/profile/address", {
        method: "PATCH",
        body: JSON.stringify({ address: trimmed }),
      });
      const saved = data.address ?? data.user?.address ?? trimmed;
      setUserProfile((prev) =>
        prev ? { ...prev, address: saved } : prev
      );
      setAddressInput(saved);
      setShowAddressModal(false);
      setMessageType("success");
      setMessage("Delivery address saved!");
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to save address"
      );
    } finally {
      setSavingAddress(false);
    }
  }

  async function trackOrder(targetOrderId?: string) {
    const trimmedOrderId = (targetOrderId ?? orderId).trim();
    if (!trimmedOrderId) {
      setTrackingError("Please enter an Order ID");
      return;
    }
    try {
      setTrackingError("");
      const data = await request(
        `/api/orders/${encodeURIComponent(trimmedOrderId)}/track`
      );
      setOrderStatus(data.order ?? data);
    } catch (error) {
      setOrderStatus(null);
      setTrackingError(
        error instanceof Error ? error.message : "Unable to track order"
      );
    }
  }

  const advanceTrackedOrder = useCallback(
    async (id: string) => {
      try {
        setTrackingError("");
        const data = await request(
          `/api/orders/${encodeURIComponent(id)}/track`,
          { method: "PATCH" }
        );
        setOrderStatus(data.order ?? data);
        void loadOrderHistory();
      } catch (error) {
        setTrackingError(
          error instanceof Error ? error.message : "Unable to update stage"
        );
      }
    },
    [request, loadOrderHistory]
  );

  async function cancelTrackedOrder(id: string) {
    try {
      setTrackingError("");
      await request(`/api/orders/${encodeURIComponent(id)}/cancel`, {
        method: "POST",
      });
      await Promise.all([trackOrder(id), loadOrderHistory()]);
      setMessageType("success");
      setMessage("Order cancelled successfully");
    } catch (error) {
      setTrackingError(
        error instanceof Error ? error.message : "Unable to cancel order"
      );
    }
  }

  async function handleGenerateDemoToken(profile: {
    city: string;
    diet: string;
    budget: number;
    allergens: string[];
    address?: string;
  }) {
    setAuthLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await response.json();
      if (!response.ok || !data.token) {
        throw new Error(data.error || "Unable to create token");
      }
      saveToken(data.token);
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Could not create demo token"
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignup(payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: string;
    budget: number;
    allergens: string[];
    address: string;
  }) {
    setAuthLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.token) {
        throw new Error(data.error || "Unable to sign up");
      }
      saveToken(data.token);
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to sign up"
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogin(payload: { email: string; password: string }) {
    setAuthLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.token) {
        throw new Error(data.error || "Invalid credentials");
      }
      saveToken(data.token);
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to log in"
      );
    } finally {
      setAuthLoading(false);
    }
  }

  function isDishOrderable(dish: Dish, restaurantCity?: string) {
    if (!userProfile) return { ok: true, reason: "" };
    const dishCity = restaurantCity ?? dish.restaurant?.city ?? "";
    if (
      dishCity &&
      dishCity.toLowerCase() !== userProfile.city.toLowerCase()
    ) {
      return { ok: false, reason: `${dishCity} only` };
    }
    if (dish.restaurant?.isOpen === false) {
      return { ok: false, reason: "Closed" };
    }
    if (dish.price > userProfile.budget) {
      return { ok: false, reason: `Over ₹${userProfile.budget}` };
    }
    if (
      userProfile.diet === "VEG" &&
      dish.vegType.toLowerCase() !== "veg"
    ) {
      return { ok: false, reason: "Non-Veg" };
    }
    if (userProfile.diet === "JAIN" && !dish.jainFriendly) {
      return { ok: false, reason: "Non-Jain" };
    }
    if (
      userProfile.diet === "EGGETARIAN" &&
      !["veg", "egg", "eggetarian"].includes(dish.vegType.toLowerCase())
    ) {
      return { ok: false, reason: "Non-Veg" };
    }
    if (
      dish.allergens?.some((a) =>
        userProfile.allergens.some(
          (b) => b.toLowerCase() === a.toLowerCase()
        )
      )
    ) {
      return { ok: false, reason: "Allergen" };
    }
    return { ok: true, reason: "" };
  }

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const categories = ["All", ...(stats?.cuisines ?? [])];
  const cities = stats?.cities ?? [
    "Bengaluru",
    "Chennai",
    "Delhi",
    "Hyderabad",
    "Mumbai",
    "Pune",
  ];
  const totalPages = Math.max(1, Math.ceil(dishTotal / dishLimit));
  const searchLower = search.trim().toLowerCase();
  const visibleMenuDishes = searchLower
    ? menuDishes.filter(
        (dish) =>
          dish.id.toLowerCase().includes(searchLower) ||
          dish.name.toLowerCase().includes(searchLower)
      )
    : menuDishes;

  if (!token) {
    return (
      <TokenGate
        cities={cities}
        message={message}
        onSaveToken={saveToken}
        onCreateDemoToken={handleGenerateDemoToken}
        onSignup={handleSignup}
        onLogin={handleLogin}
        loading={authLoading}
      />
    );
  }

  return (
    <main className="min-h-screen bg-[#fffaf4] text-gray-900 flex flex-col">
      <Header
        userProfile={userProfile}
        cartCount={cartCount}
        onOpenMobileMenu={() => setShowMobileMenu(true)}
        onResetSelection={() => {
          setSelected(null);
          setMenuDishes([]);
        }}
        onOpenAddress={() => {
          setAddressInput(userProfile?.address || "");
          setShowAddressModal(true);
        }}
        onOpenChat={() => setShowChat(true)}
        onOpenTrack={() => {
          setTrackingError("");
          setShowTrackModal(true);
          void loadOrderHistory();
        }}
        onOpenCart={() => {
          setShowCart(true);
          void loadCart();
        }}
        onLogout={() => {
          saveToken("");
          setUserProfile(null);
          setRestaurants([]);
          setDishes([]);
          setCart([]);
        }}
      />

      <MobileMenuDrawer
        open={showMobileMenu}
        userProfile={userProfile}
        cities={cities}
        cityFilter={cityFilter}
        respectPrefs={respectPrefs}
        viewMode={viewMode}
        dishTotal={dishTotal}
        restaurantCount={restaurants.length}
        totalRestaurants={stats?.totalRestaurants ?? 120}
        onClose={() => setShowMobileMenu(false)}
        onSelectCity={(city) => {
          setCityFilter(city);
          setDishPage(1);
        }}
        onToggleRespectPrefs={(value) => {
          setRespectPrefs(value);
          setDishPage(1);
        }}
        onChangeViewMode={setViewMode}
        onOpenAddress={() => {
          setAddressInput(userProfile?.address || "");
          setShowAddressModal(true);
        }}
        onOpenTrack={() => {
          setTrackingError("");
          setShowTrackModal(true);
          void loadOrderHistory();
        }}
        onOpenChat={() => setShowChat(true)}
        onLogout={() => {
          saveToken("");
          setUserProfile(null);
          setRestaurants([]);
          setDishes([]);
          setCart([]);
        }}
      />

      <section className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 pt-4 sm:pt-8 pb-4 sm:pb-6">
        <div className="bg-gradient-to-r from-orange-500 via-orange-500 to-amber-400 rounded-2xl sm:rounded-3xl p-5 sm:p-7 md:p-10 text-white shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
            <div className="max-w-2xl">
              <span className="bg-white/20 rounded-full px-3 py-1 text-[11px] sm:text-sm font-semibold inline-flex items-center gap-1.5">
                <Sparkles size={13} />
                {stats
                  ? `${stats.totalRestaurants} restaurants · ${stats.totalDishes.toLocaleString()} dishes`
                  : "Food, made personal"}
              </span>
              <h1 className="text-2xl sm:text-5xl font-black mt-3 sm:mt-4 leading-tight tracking-tight">
                What are you craving today?
              </h1>
              <p className="mt-1.5 sm:mt-2 text-white/90 text-xs sm:text-base">
                Safe ordering for {userProfile?.diet || "your"} diet · Budget ₹
                {userProfile?.budget ?? "..."}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDebouncedSearch(search.trim());
                  setDishPage(1);
                }}
                className="mt-4 sm:mt-6 bg-white rounded-xl sm:rounded-2xl flex items-center px-3.5 sm:px-4 py-2.5 sm:py-3 max-w-xl shadow-sm"
              >
                <Search className="text-gray-400 shrink-0" size={18} />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setDishPage(1);
                  }}
                  placeholder="Search dish, ID (D0001), restaurant, or cuisine..."
                  className="w-full ml-2.5 sm:ml-3 outline-none text-gray-800 text-xs sm:text-sm"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setDebouncedSearch("");
                      setDishPage(1);
                    }}
                    className="text-xs font-bold text-gray-400 hover:text-gray-700 ml-2 px-1.5"
                  >
                    ✕
                  </button>
                )}
              </form>
            </div>

            <button
              onClick={() => setShowChat(true)}
              className="hidden lg:flex self-end bg-white text-orange-600 hover:bg-orange-50 px-5 py-3.5 rounded-2xl font-black text-sm shadow-md items-center gap-2 transition shrink-0"
            >
              <Sparkles size={18} />
              Ask Genie AI to Order
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto w-full px-3.5 sm:px-6 pb-12 flex-1">
        {!selected && (
          <div className="mb-5 sm:mb-6">
            {/* Compact mobile bar: essentials upfront, full filters in left ☰ drawer */}
            <div className="md:hidden space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setShowMobileMenu(true)}
                  className="flex items-center gap-2 bg-white border border-orange-200 rounded-full px-3.5 py-1.5 text-xs font-semibold text-gray-800 shadow-2xs min-w-0"
                >
                  <SlidersHorizontal
                    size={14}
                    className="text-orange-600 shrink-0"
                  />
                  <span className="truncate">
                    {cityFilter === "all" ? "All Cities" : cityFilter}
                    {respectPrefs ? " · Safe Only" : ""}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setAddressInput(userProfile?.address || "");
                    setShowAddressModal(true);
                  }}
                  className="flex items-center gap-1.5 bg-orange-50 border border-orange-200 rounded-full px-3 py-1.5 text-xs font-semibold text-orange-700 max-w-[48%] shrink-0"
                >
                  <MapPin size={13} className="shrink-0" />
                  <span className="truncate">
                    {userProfile?.address ? userProfile.city : "+ Address"}
                  </span>
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setCategory(c);
                      setDishPage(1);
                    }}
                    className={`whitespace-nowrap px-3.5 py-1.5 rounded-full border text-xs font-semibold transition ${
                      category === c
                        ? "bg-orange-500 text-white border-orange-500"
                        : "bg-white text-gray-700"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop rich filter bar */}
            <div className="hidden md:block space-y-3">
              <div className="flex flex-wrap gap-2 items-center justify-between">
                <div className="flex flex-wrap gap-2 items-center">
                  <button
                    onClick={() => {
                      setCityFilter("all");
                      setDishPage(1);
                    }}
                    className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition ${
                      cityFilter === "all"
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white hover:bg-gray-50"
                    }`}
                  >
                    All Cities ({stats?.totalRestaurants ?? 120} Restaurants)
                  </button>
                  {userProfile && (
                    <button
                      onClick={() => {
                        setCityFilter(userProfile.city);
                        setDishPage(1);
                      }}
                      className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition ${
                        cityFilter.toLowerCase() ===
                        userProfile.city.toLowerCase()
                          ? "bg-orange-600 text-white border-orange-600"
                          : "bg-white hover:bg-orange-50"
                      }`}
                    >
                      My City ({userProfile.city})
                    </button>
                  )}
                  {cities
                    .filter(
                      (c) =>
                        !userProfile ||
                        c.toLowerCase() !== userProfile.city.toLowerCase()
                    )
                    .map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          setCityFilter(c);
                          setDishPage(1);
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition ${
                          cityFilter.toLowerCase() === c.toLowerCase()
                            ? "bg-orange-500 text-white border-orange-500"
                            : "bg-white hover:bg-gray-50"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                </div>

                <label className="flex items-center gap-2 text-sm font-medium bg-white px-3.5 py-1.5 rounded-full border cursor-pointer">
                  <input
                    type="checkbox"
                    checked={respectPrefs}
                    onChange={(e) => {
                      setRespectPrefs(e.target.checked);
                      setDishPage(1);
                    }}
                    className="accent-orange-500"
                  />
                  Match my diet &amp; budget
                </label>
              </div>

              <div className="flex flex-wrap gap-2 items-center justify-between">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {categories.map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        setCategory(c);
                        setDishPage(1);
                      }}
                      className={`whitespace-nowrap px-4 py-1.5 rounded-full border text-sm font-semibold transition ${
                        category === c
                          ? "bg-orange-500 text-white border-orange-500"
                          : "bg-white hover:bg-gray-50"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1 bg-white p-1 rounded-full border text-xs font-bold">
                  {(
                    [
                      ["all", "All"],
                      ["dishes", `Products (${dishTotal})`],
                      ["restaurants", `Restaurants (${restaurants.length})`],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      onClick={() => setViewMode(mode)}
                      className={`px-3.5 py-1.5 rounded-full transition ${
                        viewMode === mode
                          ? "bg-orange-500 text-white"
                          : "text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {selected ? (
          <>
            <button
              onClick={() => {
                setSelected(null);
                setMenuDishes([]);
              }}
              className="text-orange-600 font-semibold mb-5 text-sm"
            >
              ← Back to all restaurants &amp; products
            </button>
            <div className="bg-white rounded-3xl overflow-hidden border mb-8 grid md:grid-cols-3">
              <div className="relative h-52 md:h-auto bg-orange-100">
                <Image
                  src={getCuisineImage(selected.cuisine)}
                  alt={selected.name}
                  fill
                  unoptimized
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
              </div>
              <div className="p-6 md:col-span-2">
                <div className="flex items-center gap-2 text-xs font-bold text-orange-600">
                  <span>{selected.city}</span>
                  <span>·</span>
                  <span>{selected.cuisine}</span>
                </div>
                <h2 className="text-3xl font-black mt-1">{selected.name}</h2>
                <p className="text-gray-500 mt-1 text-sm">
                  ⭐ {selected.rating} · {selected.openHours || "Open daily"}
                </p>
                {selected.description && (
                  <p className="text-sm text-gray-500 mt-3">
                    {selected.description}
                  </p>
                )}
              </div>
            </div>

            <h3 className="text-xl font-bold mb-4">
              Menu ({visibleMenuDishes.length} matching dishes)
            </h3>
            {loading ? (
              <MenuSkeleton />
            ) : visibleMenuDishes.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border text-center text-gray-500">
                <p className="font-semibold text-gray-700">
                  No safe dishes available at {selected.name}
                </p>
                <p className="text-sm mt-1">
                  Check if this restaurant is in your profile city (
                  {userProfile?.city}) or matches your diet &amp; allergens.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleMenuDishes.map((dish) => (
                  <div
                    key={dish.id}
                    className="bg-white rounded-2xl border overflow-hidden flex flex-col hover:shadow-md transition"
                  >
                    <div className="relative h-44 bg-orange-50">
                      <Image
                        src={getDishImage(dish.name, selected.cuisine)}
                        alt={dish.name}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                      <span
                        className={`absolute top-3 left-3 text-xs font-bold px-2.5 py-1 rounded-full shadow-sm ${
                          dish.vegType.toLowerCase() === "veg"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {dish.vegType.toUpperCase()}
                      </span>
                      {dish.jainFriendly && (
                        <span className="absolute top-3 right-3 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                          Jain
                        </span>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-mono text-gray-400">
                          {dish.id}
                        </span>
                        <h4 className="text-lg font-bold">{dish.name}</h4>
                        <div className="flex flex-wrap gap-3 text-xs text-gray-500 mt-1.5">
                          <span>⭐ {dish.rating ?? "Popular"}</span>
                          {dish.prepMinutes && (
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> {dish.prepMinutes}m
                            </span>
                          )}
                          {dish.spiceLevel && (
                            <span className="flex items-center gap-1">
                              <Flame size={12} className="text-orange-500" />{" "}
                              Spice {dish.spiceLevel}/5
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-between items-center mt-5">
                        <b className="text-xl">₹{dish.price}</b>
                        <button
                          onClick={() => void addToCartById(dish.id, dish.name)}
                          disabled={addingDishId === dish.id}
                          className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-4 py-2 font-bold flex gap-1 items-center transition disabled:opacity-50"
                        >
                          <Plus size={17} />{" "}
                          {addingDishId === dish.id ? "Adding..." : "Add"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : loading && dishes.length === 0 && restaurants.length === 0 ? (
          <CatalogSkeleton />
        ) : (
          <div className="space-y-12">
            {(viewMode === "all" || viewMode === "dishes") && (
              <div>
                <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                  <div>
                    <h2 className="text-2xl font-black">
                      All Products &amp; Dishes
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">
                      Showing {dishes.length.toLocaleString()} of{" "}
                      {dishTotal.toLocaleString()} products (Page {dishPage} of{" "}
                      {totalPages})
                      {loading ? " · Updating..." : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={dishLimit}
                      onChange={(e) => {
                        setDishLimit(Number(e.target.value));
                        setDishPage(1);
                      }}
                      aria-label="Products per page"
                      className="border rounded-full px-3 py-1.5 text-xs font-semibold bg-white"
                    >
                      <option value={48}>48 / page</option>
                      <option value={120}>120 / page</option>
                      <option value={500}>500 / page</option>
                      <option value={3000}>All (3,000)</option>
                    </select>
                    <button
                      onClick={() => setDishPage((p) => Math.max(1, p - 1))}
                      disabled={dishPage <= 1}
                      className="p-2 rounded-full border bg-white disabled:opacity-40 hover:bg-gray-50"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span className="text-sm font-semibold px-2">
                      {dishPage} / {totalPages}
                    </span>
                    <button
                      onClick={() =>
                        setDishPage((p) => Math.min(totalPages, p + 1))
                      }
                      disabled={dishPage >= totalPages}
                      className="p-2 rounded-full border bg-white disabled:opacity-40 hover:bg-gray-50"
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>

                {dishes.length === 0 ? (
                  <div className="bg-white p-8 rounded-2xl border text-center text-gray-500">
                    No dishes match your current filters.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {dishes.map((dish) => {
                      const status = isDishOrderable(dish);
                      return (
                        <div
                          key={dish.id}
                          className="bg-white rounded-2xl border overflow-hidden hover:shadow-md transition flex flex-col"
                        >
                          <div className="relative h-40 bg-orange-50">
                            <Image
                              src={getDishImage(
                                dish.name,
                                dish.restaurant?.cuisine
                              )}
                              alt={dish.name}
                              fill
                              unoptimized
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                              className="object-cover"
                            />
                            <span
                              className={`absolute top-2.5 left-2.5 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                dish.vegType.toLowerCase() === "veg"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {dish.vegType.toUpperCase()}
                            </span>
                            {dish.jainFriendly && (
                              <span className="absolute top-2.5 right-2.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                Jain
                              </span>
                            )}
                          </div>
                          <div className="p-4 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-bold text-base line-clamp-1">
                                  {dish.name}
                                </h3>
                                <span className="text-[11px] font-mono text-gray-400 shrink-0">
                                  {dish.id}
                                </span>
                              </div>
                              <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                                {dish.restaurant?.name} · {dish.restaurant?.city}
                              </p>
                              <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
                                <span>⭐ {dish.rating ?? "4.0"}</span>
                                {dish.prepMinutes && (
                                  <span>{dish.prepMinutes + 14} min ETA</span>
                                )}
                                {dish.allergens &&
                                  dish.allergens.length > 0 && (
                                    <span className="text-amber-700 truncate">
                                      Allergens: {dish.allergens.join(", ")}
                                    </span>
                                  )}
                              </div>
                            </div>
                            <div className="flex justify-between items-center mt-4">
                              <b className="text-lg">₹{dish.price}</b>
                              <button
                                onClick={() =>
                                  void addToCartById(dish.id, dish.name)
                                }
                                disabled={
                                  dish.restaurant?.isOpen === false ||
                                  addingDishId === dish.id
                                }
                                title={
                                  status.ok
                                    ? "Add to cart"
                                    : `Profile restriction: ${status.reason}`
                                }
                                className={`rounded-xl px-3.5 py-1.5 text-sm font-bold flex gap-1 items-center transition disabled:opacity-40 ${
                                  status.ok
                                    ? "bg-orange-500 hover:bg-orange-600 text-white"
                                    : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                                }`}
                              >
                                <Plus size={15} />
                                {addingDishId === dish.id
                                  ? "Adding..."
                                  : dish.restaurant?.isOpen === false
                                  ? "Closed"
                                  : status.ok
                                  ? "Add"
                                  : status.reason}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {dishTotal > dishes.length && (
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    {dishPage < totalPages && (
                      <button
                        onClick={() =>
                          setDishPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="px-5 py-2.5 rounded-full bg-white border font-bold text-sm hover:bg-gray-50"
                      >
                        Next Page ({dishPage + 1} / {totalPages}) →
                      </button>
                    )}
                    {dishLimit < dishTotal && (
                      <button
                        onClick={() => {
                          setDishLimit(3000);
                          setDishPage(1);
                        }}
                        className="px-5 py-2.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition"
                      >
                        Show All {dishTotal.toLocaleString()} Products
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {(viewMode === "all" || viewMode === "restaurants") && (
              <div>
                <div className="flex justify-between items-center mb-5">
                  <div>
                    <h2 className="text-2xl font-black">All Restaurants</h2>
                    <p className="text-sm text-gray-500 mt-1">
                      {restaurants.length} restaurants loaded
                    </p>
                  </div>
                  <button
                    onClick={() => void refreshAll()}
                    className="text-orange-600 font-semibold text-sm"
                  >
                    Refresh ↻
                  </button>
                </div>

                {restaurants.length === 0 ? (
                  <div className="bg-white p-8 rounded-2xl text-gray-500 border text-center">
                    No restaurants match your current filters.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {restaurants.map((restaurant) => (
                      <button
                        key={restaurant.id}
                        onClick={() => void openRestaurant(restaurant)}
                        className="text-left bg-white rounded-3xl overflow-hidden border hover:shadow-lg transition flex flex-col"
                      >
                        <div className="relative h-44 w-full bg-orange-100">
                          <Image
                            src={getCuisineImage(restaurant.cuisine)}
                            alt={restaurant.name}
                            fill
                            unoptimized
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="object-cover"
                          />
                          <span className="absolute top-3 left-3 bg-white/95 text-gray-800 text-xs font-bold px-2.5 py-1 rounded-full">
                            {restaurant.city}
                          </span>
                          {!restaurant.isOpen && (
                            <span className="absolute top-3 right-3 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                              Closed
                            </span>
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between gap-2">
                              <h3 className="font-black text-xl">
                                {restaurant.name}
                              </h3>
                              <span className="text-sm flex items-center gap-1 shrink-0">
                                <Star size={14} className="text-amber-500" />{" "}
                                {restaurant.rating}
                              </span>
                            </div>
                            <p className="text-sm text-gray-500 mt-1">
                              <span className="font-mono text-xs text-gray-400 mr-1.5">
                                {restaurant.id}
                              </span>
                              {restaurant.cuisine}
                              {restaurant._count?.dishes
                                ? ` · ${restaurant._count.dishes} dishes`
                                : ""}
                            </p>
                            <p className="text-sm text-gray-400 mt-2 line-clamp-2">
                              {restaurant.description ||
                                "Delicious food awaits you."}
                            </p>
                          </div>
                          <div className="mt-4 text-orange-600 font-bold text-sm flex items-center gap-2">
                            <Utensils size={15} /> Explore menu →
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <CartDrawer
        open={showCart}
        userProfile={userProfile}
        cart={cart}
        total={total}
        preview={preview}
        highValueRequired={highValueRequired}
        orderResult={orderResult}
        orderId={orderId}
        onClose={() => setShowCart(false)}
        onOpenAddress={() => {
          setAddressInput(userProfile?.address || "");
          setShowAddressModal(true);
        }}
        onUpdateQuantity={updateCartQuantity}
        onClearCart={clearCart}
        onPreviewOrder={handlePreviewOrder}
        onPlaceOrder={handlePlaceOrder}
        onTrackNewOrder={() => {
          setShowCart(false);
          setShowTrackModal(true);
          void Promise.all([trackOrder(), loadOrderHistory()]);
        }}
      />

      <OrderTrackingModal
        open={showTrackModal}
        orderId={orderId}
        orderStatus={orderStatus}
        orderHistory={orderHistory}
        loadingHistory={loadingHistory}
        trackingError={trackingError}
        onChangeOrderId={setOrderId}
        onClose={() => setShowTrackModal(false)}
        onTrack={trackOrder}
        onAdvance={advanceTrackedOrder}
        onCancel={cancelTrackedOrder}
        onRefreshHistory={loadOrderHistory}
      />

      <AddressModal
        open={showAddressModal}
        userProfile={userProfile}
        addressInput={addressInput}
        saving={savingAddress}
        onChange={setAddressInput}
        onClose={() => setShowAddressModal(false)}
        onSave={saveAddress}
      />

      <GenieChatDrawer
        open={showChat}
        token={token}
        onClose={() => setShowChat(false)}
        onAddDish={addToCartById}
        onCartOrOrderChanged={async () => {
          await Promise.all([loadCart(), loadOrderHistory()]);
        }}
        onOrderPlaced={(newOrderId, newTotal) => {
          setOrderId(newOrderId);
          setMessageType("success");
          setMessage(`Order ${newOrderId} placed (₹${newTotal})!`);
        }}
      />

      {message && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl p-4 shadow-xl border flex items-start gap-3 ${
            messageType === "error"
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-green-50 border-green-200 text-green-900"
          }`}
        >
          {messageType === "error" ? (
            <AlertCircle size={20} className="shrink-0 mt-0.5 text-red-600" />
          ) : (
            <CheckCircle2 size={20} className="shrink-0 mt-0.5 text-green-600" />
          )}
          <div className="flex-1 text-sm">
            <p className="font-semibold">{message}</p>
            {messageType === "error" && userProfile && (
              <button
                onClick={() => {
                  setCityFilter(userProfile.city);
                  setRespectPrefs(true);
                  setDishPage(1);
                  setSelected(null);
                  setMessage("");
                }}
                className="mt-2 inline-block text-xs font-bold underline text-red-700 hover:text-red-900"
              >
                Show only orderable items in {userProfile.city} →
              </button>
            )}
          </div>
          <button
            onClick={() => setMessage("")}
            className="text-xs font-bold opacity-60 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      <footer className="text-center py-6 text-gray-400 text-xs sm:text-sm border-t border-orange-100 bg-white">
        Twiggy Genie · Safety-checked AI food commerce · Simulated order
        lifecycle tracking
      </footer>
    </main>
  );
}
