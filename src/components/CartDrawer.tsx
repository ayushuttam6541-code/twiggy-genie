"use client";

import {
  MapPin,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { CartItem, OrderPreview, UserProfile } from "@/components/types";

type CartDrawerProps = {
  open: boolean;
  userProfile: UserProfile | null;
  cart: CartItem[];
  total: number;
  preview: OrderPreview | null;
  highValueRequired: boolean;
  orderResult: string;
  orderId: string;
  onClose: () => void;
  onOpenAddress: () => void;
  onUpdateQuantity: (dishId: string, quantity: number) => Promise<void>;
  onClearCart: () => Promise<void>;
  onPreviewOrder: (confirmHighValue?: boolean) => Promise<void>;
  onPlaceOrder: (confirmHighValue?: boolean) => Promise<void>;
  onTrackNewOrder: () => void;
};

export function CartDrawer({
  open,
  userProfile,
  cart,
  total,
  preview,
  highValueRequired,
  orderResult,
  orderId,
  onClose,
  onOpenAddress,
  onUpdateQuantity,
  onClearCart,
  onPreviewOrder,
  onPlaceOrder,
  onTrackNewOrder,
}: CartDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md h-full p-6 overflow-y-auto flex flex-col justify-between shadow-2xl"
      >
        <div>
          <div className="flex justify-between items-center pb-4 border-b">
            <h2 className="text-2xl font-black">Your Cart</h2>
            <div className="flex items-center gap-3">
              {cart.length > 0 && (
                <button
                  onClick={() => void onClearCart()}
                  className="text-xs font-semibold text-red-600 hover:underline flex items-center gap-1"
                >
                  <Trash2 size={13} /> Clear
                </button>
              )}
              <button
                onClick={onClose}
                className="text-gray-500 hover:text-gray-800 text-lg font-bold"
              >
                ✕
              </button>
            </div>
          </div>

          {cart.length === 0 ? (
            <div className="mt-12 text-center space-y-2">
              <p className="text-4xl">🛒</p>
              <p className="font-bold text-gray-800">Your cart is empty</p>
              <p className="text-sm text-gray-500">
                Browse restaurants or ask Genie AI to build a meal for you.
              </p>
            </div>
          ) : (
            <div className="mt-2">
              {cart.map((item) => (
                <div
                  key={item.dishId}
                  className="py-4 border-b flex justify-between items-center gap-3"
                >
                  <div className="min-w-0">
                    <b className="block truncate">{item.dishName}</b>
                    {item.restaurantName && (
                      <p className="text-xs text-gray-400 truncate">
                        {item.restaurantName}
                      </p>
                    )}
                    <p className="text-sm text-gray-500">
                      ₹{item.price} × {item.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() =>
                        void onUpdateQuantity(item.dishId, item.quantity - 1)
                      }
                      className="p-1.5 rounded-lg border hover:bg-gray-100"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-bold w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() =>
                        void onUpdateQuantity(item.dishId, item.quantity + 1)
                      }
                      className="p-1.5 rounded-lg border hover:bg-gray-100"
                      aria-label="Increase quantity"
                    >
                      <Plus size={14} />
                    </button>
                    <b className="ml-2 w-16 text-right">
                      ₹{item.price * item.quantity}
                    </b>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-6 border-t mt-6 space-y-3">
          <div className="bg-gray-50 border rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-600 flex items-center gap-1">
                <MapPin size={13} className="text-orange-600" />
                Delivery Address ({userProfile?.city})
              </span>
              <button
                onClick={onOpenAddress}
                className="text-xs font-bold text-orange-600 hover:underline"
              >
                {userProfile?.address ? "Edit" : "+ Add Address"}
              </button>
            </div>
            <p className="text-sm text-gray-800 mt-1">
              {userProfile?.address || (
                <span className="text-red-500 font-medium">
                  Delivery address required before placing order
                </span>
              )}
            </p>
          </div>

          <div className="flex justify-between text-xl font-black">
            <span>Total</span>
            <span>₹{total}</span>
          </div>

          {orderResult && (
            <div className="rounded-xl bg-green-50 border border-green-200 text-green-800 p-3 text-sm space-y-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                <span>{orderResult}</span>
              </div>
              {orderId && (
                <button
                  onClick={onTrackNewOrder}
                  className="text-xs font-bold underline text-green-900 hover:text-green-700"
                >
                  Track This Order →
                </button>
              )}
            </div>
          )}

          {highValueRequired && !preview && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2.5">
              <p className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle size={15} className="text-amber-600" />
                High-Value Confirmation (&gt; ₹2,000)
              </p>
              <p className="text-xs text-amber-800">
                Your order exceeds ₹2,000. Please confirm explicitly to proceed.
              </p>
              <button
                onClick={() => void onPreviewOrder(true)}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-xl font-bold text-sm transition"
              >
                Confirm High-Value Preview
              </button>
            </div>
          )}

          {cart.length > 0 && !preview && !highValueRequired && (
            <button
              onClick={() => void onPreviewOrder(false)}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-xl font-bold transition"
            >
              Preview Order
            </button>
          )}

          {preview && (
            <div className="bg-orange-50 p-4 rounded-2xl border border-orange-200 space-y-3">
              <div>
                <p className="text-sm font-bold text-orange-950">
                  Order Summary · ₹{preview.total}
                </p>
                <p className="text-xs text-orange-800 mt-0.5">
                  ETA: {preview.etaLabel || "25–30 mins"} · Expires in{" "}
                  {preview.expiresInMinutes} min
                </p>
              </div>
              <button
                onClick={() => void onPlaceOrder(preview.total > 2000)}
                className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-xl font-bold transition"
              >
                Confirm &amp; Place Order
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
