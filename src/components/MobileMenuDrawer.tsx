"use client";

import {
  X,
  MapPin,
  Package,
  Sparkles,
  LogOut,
  SlidersHorizontal,
  ShieldCheck,
} from "lucide-react";
import { UserProfile } from "@/components/types";

type MobileMenuDrawerProps = {
  open: boolean;
  userProfile: UserProfile | null;
  cities: string[];
  cityFilter: string;
  respectPrefs: boolean;
  viewMode: "all" | "dishes" | "restaurants";
  dishTotal: number;
  restaurantCount: number;
  totalRestaurants: number;
  onClose: () => void;
  onSelectCity: (city: string) => void;
  onToggleRespectPrefs: (value: boolean) => void;
  onChangeViewMode: (mode: "all" | "dishes" | "restaurants") => void;
  onOpenAddress: () => void;
  onOpenTrack: () => void;
  onOpenChat: () => void;
  onLogout: () => void;
};

export function MobileMenuDrawer({
  open,
  userProfile,
  cities,
  cityFilter,
  respectPrefs,
  viewMode,
  dishTotal,
  restaurantCount,
  totalRestaurants,
  onClose,
  onSelectCity,
  onToggleRespectPrefs,
  onChangeViewMode,
  onOpenAddress,
  onOpenTrack,
  onOpenChat,
  onLogout,
}: MobileMenuDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex md:hidden">
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-[85%] max-w-xs bg-[#fffaf4] h-full shadow-2xl flex flex-col border-r border-orange-100">
        <div className="px-5 py-4 bg-white border-b border-orange-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-black text-lg shadow-sm">
              T
            </span>
            <div>
              <span className="text-lg font-black text-orange-600 tracking-tight block leading-none">
                twiggy genie
              </span>
              <span className="text-[11px] text-gray-400 font-medium">
                Menu &amp; Filters
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-2 rounded-full hover:bg-gray-100 text-gray-600"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {userProfile && (
            <div className="bg-white rounded-2xl p-4 border border-orange-100 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-600 flex items-center gap-1">
                  <ShieldCheck size={14} /> Safety Profile
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700">
                  {userProfile.diet}
                </span>
              </div>
              <p className="text-sm font-bold text-gray-800">
                {userProfile.city} · Budget ₹{userProfile.budget}
              </p>
              {userProfile.allergens.length > 0 && (
                <p className="text-xs text-amber-700">
                  Allergens blocked: {userProfile.allergens.join(", ")}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-1">
              Quick Actions
            </p>
            <button
              onClick={() => {
                onClose();
                onOpenAddress();
              }}
              className="w-full bg-white hover:bg-orange-50 border rounded-2xl p-3.5 flex items-center gap-3 text-left transition"
            >
              <MapPin size={18} className="text-orange-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-gray-800">
                  Delivery Address
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {userProfile?.address || "Tap to add your delivery address"}
                </p>
              </div>
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenTrack();
              }}
              className="w-full bg-white hover:bg-orange-50 border rounded-2xl p-3.5 flex items-center gap-3 text-left transition"
            >
              <Package size={18} className="text-orange-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-gray-800">
                  Orders &amp; Live Tracking
                </p>
                <p className="text-xs text-gray-500">
                  View history, track &amp; cancel orders
                </p>
              </div>
            </button>

            <button
              onClick={() => {
                onClose();
                onOpenChat();
              }}
              className="w-full bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-2xl p-3.5 flex items-center gap-3 text-left shadow-sm"
            >
              <Sparkles size={18} className="shrink-0" />
              <div>
                <p className="text-sm font-bold">Ask Genie AI</p>
                <p className="text-xs text-white/90">
                  Order in Hinglish or English
                </p>
              </div>
            </button>
          </div>

          <div className="space-y-3 bg-white rounded-2xl p-4 border">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-orange-600" />
              Filters &amp; View
            </p>

            <label className="flex items-center justify-between gap-2 text-sm font-semibold text-gray-700 py-1 cursor-pointer">
              <span>Match my diet &amp; budget</span>
              <input
                type="checkbox"
                checked={respectPrefs}
                onChange={(e) => onToggleRespectPrefs(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
            </label>

            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">
                Show Section
              </p>
              <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1 rounded-xl text-xs font-bold">
                {(
                  [
                    ["all", "All"],
                    ["dishes", `Dishes (${dishTotal})`],
                    ["restaurants", `Places (${restaurantCount})`],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    onClick={() => {
                      onChangeViewMode(mode);
                      onClose();
                    }}
                    className={`py-2 px-1.5 rounded-lg transition truncate ${
                      viewMode === mode
                        ? "bg-orange-500 text-white shadow-xs"
                        : "text-gray-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 mb-2">
                Filter by City
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    onSelectCity("all");
                    onClose();
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    cityFilter === "all"
                      ? "bg-gray-900 text-white border-gray-900"
                      : "bg-white text-gray-700"
                  }`}
                >
                  All ({totalRestaurants})
                </button>
                {userProfile && (
                  <button
                    onClick={() => {
                      onSelectCity(userProfile.city);
                      onClose();
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      cityFilter.toLowerCase() ===
                      userProfile.city.toLowerCase()
                        ? "bg-orange-600 text-white border-orange-600"
                        : "bg-orange-50 text-orange-700 border-orange-200"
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
                        onSelectCity(c);
                        onClose();
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        cityFilter.toLowerCase() === c.toLowerCase()
                          ? "bg-orange-500 text-white border-orange-500"
                          : "bg-white text-gray-700"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-white border-t border-orange-100">
          <button
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold text-sm flex items-center justify-center gap-2"
          >
            <LogOut size={16} />
            Switch Account / Token
          </button>
        </div>
      </aside>
    </div>
  );
}
