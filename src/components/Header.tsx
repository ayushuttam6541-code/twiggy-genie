"use client";

import {
  MapPin,
  ShoppingBag,
  Package,
  Sparkles,
  LogOut,
} from "lucide-react";
import { UserProfile } from "@/components/types";

type HeaderProps = {
  userProfile: UserProfile | null;
  cartCount: number;
  onResetSelection: () => void;
  onOpenAddress: () => void;
  onOpenChat: () => void;
  onOpenTrack: () => void;
  onOpenCart: () => void;
  onLogout: () => void;
};

export function Header({
  userProfile,
  cartCount,
  onResetSelection,
  onOpenAddress,
  onOpenChat,
  onOpenTrack,
  onOpenCart,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-orange-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onResetSelection}
          className="flex items-center gap-2.5 group"
        >
          <span className="h-9 w-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-black text-lg shadow-sm group-hover:bg-orange-600 transition">
            T
          </span>
          <div className="text-left">
            <span className="text-xl font-black text-orange-600 tracking-tight block leading-none">
              twiggy genie
            </span>
            <span className="text-[11px] text-gray-400 font-medium">
              AI Food Commerce
            </span>
          </div>
        </button>

        <div className="flex flex-wrap gap-2 sm:gap-2.5 items-center">
          <button
            onClick={onOpenAddress}
            className="flex text-xs sm:text-sm text-gray-700 items-center gap-1.5 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-full transition max-w-[220px]"
            title={
              userProfile?.address
                ? `Delivery address: ${userProfile.address}`
                : "Add delivery address"
            }
          >
            <MapPin size={15} className="text-orange-600 shrink-0" />
            <span className="truncate font-medium">
              {userProfile
                ? userProfile.address
                  ? `${userProfile.city} · ${userProfile.address}`
                  : `${userProfile.city} · + Add Address`
                : "Loading..."}
            </span>
          </button>

          <button
            onClick={onOpenChat}
            className="flex text-xs sm:text-sm items-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-3.5 py-2 rounded-full font-bold shadow-sm transition"
          >
            <Sparkles size={15} />
            Genie AI
          </button>

          <button
            onClick={onOpenTrack}
            className="flex text-xs sm:text-sm text-gray-700 items-center gap-1.5 border bg-white hover:bg-gray-50 px-3.5 py-2 rounded-full font-semibold transition"
          >
            <Package size={15} className="text-orange-600" />
            Orders &amp; Track
          </button>

          <button
            onClick={onOpenCart}
            className="relative bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-full flex gap-2 items-center text-xs sm:text-sm font-bold transition"
          >
            <ShoppingBag size={16} />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="bg-orange-500 text-white rounded-full px-2 py-0.5 text-[11px] leading-none">
                {cartCount}
              </span>
            )}
          </button>

          <button
            onClick={onLogout}
            title="Switch bearer token"
            aria-label="Switch bearer token"
            className="p-2 rounded-full border text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
