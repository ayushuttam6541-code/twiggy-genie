"use client";

import {
  MapPin,
  ShoppingBag,
  Package,
  Sparkles,
  LogOut,
  Menu,
} from "lucide-react";
import { UserProfile } from "@/components/types";

type HeaderProps = {
  userProfile: UserProfile | null;
  cartCount: number;
  onOpenMobileMenu: () => void;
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
  onOpenMobileMenu,
  onResetSelection,
  onOpenAddress,
  onOpenChat,
  onOpenTrack,
  onOpenCart,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-orange-100">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            aria-label="Open menu and filters"
            className="md:hidden p-2 -ml-1 rounded-xl text-gray-700 hover:bg-orange-50 active:bg-orange-100 transition shrink-0"
          >
            <Menu size={22} />
          </button>

          <button
            onClick={onResetSelection}
            className="flex items-center gap-2 sm:gap-2.5 group min-w-0"
          >
            <span className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-orange-500 text-white flex items-center justify-center font-black text-base sm:text-lg shadow-sm group-hover:bg-orange-600 transition shrink-0">
              T
            </span>
            <div className="text-left min-w-0">
              <span className="text-lg sm:text-xl font-black text-orange-600 tracking-tight block leading-none truncate">
                twiggy genie
              </span>
              <span className="hidden sm:block text-[11px] text-gray-400 font-medium">
                AI Food Commerce
              </span>
            </div>
          </button>
        </div>

        {/* Mobile compact primary actions */}
        <div className="flex md:hidden items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenChat}
            className="flex text-xs items-center gap-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white px-3 py-2 rounded-full font-bold shadow-sm"
          >
            <Sparkles size={14} />
            Genie
          </button>
          <button
            onClick={onOpenCart}
            aria-label="Open cart"
            className="relative bg-gray-900 text-white px-3 py-2 rounded-full flex gap-1.5 items-center text-xs font-bold"
          >
            <ShoppingBag size={15} />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="bg-orange-500 text-white rounded-full px-1.5 py-0.5 text-[10px] leading-none">
                {cartCount}
              </span>
            )}
          </button>
        </div>

        {/* Desktop full navigation */}
        <div className="hidden md:flex flex-wrap gap-2.5 items-center">
          <button
            onClick={onOpenAddress}
            className="flex text-sm text-gray-700 items-center gap-1.5 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-full transition max-w-[220px]"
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
            className="flex text-sm items-center gap-1.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white px-3.5 py-2 rounded-full font-bold shadow-sm transition"
          >
            <Sparkles size={15} />
            Genie AI
          </button>

          <button
            onClick={onOpenTrack}
            className="flex text-sm text-gray-700 items-center gap-1.5 border bg-white hover:bg-gray-50 px-3.5 py-2 rounded-full font-semibold transition"
          >
            <Package size={15} className="text-orange-600" />
            Orders &amp; Track
          </button>

          <button
            onClick={onOpenCart}
            className="relative bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-full flex gap-2 items-center text-sm font-bold transition"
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
