"use client";

import { MapPin } from "lucide-react";
import { UserProfile } from "@/components/types";

type AddressModalProps = {
  open: boolean;
  userProfile: UserProfile | null;
  addressInput: string;
  saving: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSave: () => Promise<void>;
};

export function AddressModal({
  open,
  userProfile,
  addressInput,
  saving,
  onChange,
  onClose,
  onSave,
}: AddressModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border space-y-4"
      >
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-black flex items-center gap-2">
            <MapPin size={20} className="text-orange-600" />
            Delivery Address
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 font-bold"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-gray-500">
          City: <b>{userProfile?.city}</b> · Diet: <b>{userProfile?.diet}</b> ·
          Budget: <b>₹{userProfile?.budget}</b>
        </p>
        <textarea
          rows={3}
          value={addressInput}
          onChange={(e) => onChange(e.target.value)}
          placeholder="House / Flat No., Building, Street, Landmark, Pincode..."
          className="w-full border rounded-2xl p-3 text-sm outline-none focus:border-orange-500"
        />
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border text-sm font-semibold hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => void onSave()}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold transition disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Address"}
          </button>
        </div>
      </div>
    </div>
  );
}
