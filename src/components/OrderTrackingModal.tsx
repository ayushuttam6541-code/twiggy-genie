"use client";

import { useEffect, useState } from "react";
import { Package, Clock, Play, Pause, Info, History } from "lucide-react";
import { TrackedOrder } from "@/components/types";

type OrderTrackingModalProps = {
  open: boolean;
  orderId: string;
  orderStatus: TrackedOrder | null;
  orderHistory: TrackedOrder[];
  loadingHistory: boolean;
  trackingError: string;
  onChangeOrderId: (value: string) => void;
  onClose: () => void;
  onTrack: (id?: string) => Promise<void>;
  onAdvance: (id: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onRefreshHistory: () => Promise<void>;
};

export function OrderTrackingModal({
  open,
  orderId,
  orderStatus,
  orderHistory,
  loadingHistory,
  trackingError,
  onChangeOrderId,
  onClose,
  onTrack,
  onAdvance,
  onCancel,
  onRefreshHistory,
}: OrderTrackingModalProps) {
  const [autoSim, setAutoSim] = useState(false);

  useEffect(() => {
    if (!open || !autoSim || !orderStatus) return;
    if (
      orderStatus.status === "DELIVERED" ||
      orderStatus.status === "CANCELLED"
    ) {
      return;
    }

    const timer = setInterval(() => {
      void onAdvance(orderStatus.id);
    }, 3000);

    return () => clearInterval(timer);
  }, [open, autoSim, orderStatus, onAdvance]);

  if (!open) return null;

  const isSimulating =
    autoSim &&
    Boolean(orderStatus) &&
    orderStatus?.status !== "DELIVERED" &&
    orderStatus?.status !== "CANCELLED";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={() => {
        setAutoSim(false);
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border space-y-5"
      >
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-black flex items-center gap-2">
            <Package size={20} className="text-orange-600" />
            Orders &amp; Delivery Tracking
          </h3>
          <button
            onClick={() => {
              setAutoSim(false);
              onClose();
            }}
            className="text-gray-400 hover:text-gray-700 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
          <Info size={15} className="shrink-0 mt-0.5 text-amber-600" />
          <span>
            <b>Simulated Lifecycle Mode:</b> Stages and ETAs are simulated in
            PostgreSQL for demo verification (not live GPS tracking).
          </span>
        </div>

        <div className="flex gap-2">
          <input
            value={orderId}
            onChange={(e) => onChangeOrderId(e.target.value)}
            placeholder="Enter Order ID"
            className="flex-1 rounded-xl border p-3 text-sm outline-none focus:border-orange-500"
          />
          <button
            onClick={() => void onTrack()}
            className="rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-3 font-bold text-white text-sm transition"
          >
            Track
          </button>
        </div>

        {trackingError && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl p-2.5">
            {trackingError}
          </p>
        )}

        {orderStatus && (
          <div className="rounded-2xl bg-orange-50/70 p-4 border border-orange-100 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      orderStatus.status === "CANCELLED"
                        ? "bg-red-100 text-red-800"
                        : orderStatus.status === "DELIVERED"
                        ? "bg-green-100 text-green-800"
                        : "bg-orange-200 text-orange-900"
                    }`}
                  >
                    {orderStatus.status}
                  </span>
                  {orderStatus.etaLabel && (
                    <span className="text-xs font-semibold text-gray-600 flex items-center gap-1">
                      <Clock size={12} className="text-orange-600" />
                      {orderStatus.etaLabel}
                    </span>
                  )}
                </div>
                {orderStatus.label && (
                  <p className="font-bold text-base text-gray-900 mt-1.5">
                    {orderStatus.label}
                  </p>
                )}
              </div>
              <span className="font-black text-lg text-orange-950">
                ₹{orderStatus.total}
              </span>
            </div>

            {orderStatus.message && (
              <p className="text-xs text-gray-600">{orderStatus.message}</p>
            )}

            {orderStatus.lifecycle && orderStatus.status !== "CANCELLED" && (
              <div className="space-y-2.5 pt-1">
                {orderStatus.lifecycle.steps.map((step) => (
                  <div key={step.status} className="flex items-start gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                        step.completed
                          ? "bg-green-600 text-white"
                          : step.active
                          ? "bg-orange-500 text-white ring-4 ring-orange-200"
                          : "bg-white border text-gray-400"
                      }`}
                    >
                      {step.completed ? "✓" : step.step}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          step.active || step.completed
                            ? "text-gray-900"
                            : "text-gray-400"
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {step.status} · {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {orderStatus.items && orderStatus.items.length > 0 && (
              <p className="text-xs text-gray-600 border-t border-orange-200/70 pt-2">
                Items:{" "}
                {orderStatus.items
                  .map((item) => `${item.name} × ${item.quantity}`)
                  .join(", ")}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {orderStatus.status !== "DELIVERED" &&
                  orderStatus.status !== "CANCELLED" && (
                    <>
                      <button
                        onClick={() => void onAdvance(orderStatus.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition"
                      >
                        Next Stage →
                      </button>
                      <button
                        onClick={() => setAutoSim((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 transition ${
                          isSimulating
                            ? "bg-gray-900 text-white border-gray-900"
                            : "bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {isSimulating ? (
                          <>
                            <Pause size={12} /> Pause Sim
                          </>
                        ) : (
                          <>
                            <Play size={12} /> Auto Simulate
                          </>
                        )}
                      </button>
                    </>
                  )}
              </div>
              {["PLACED", "ACCEPTED"].includes(orderStatus.status) && (
                <button
                  onClick={() => {
                    setAutoSim(false);
                    void onCancel(orderStatus.id);
                  }}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  Cancel Order
                </button>
              )}
            </div>
          </div>
        )}

        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-bold text-sm text-gray-800 flex items-center gap-1.5">
              <History size={15} className="text-orange-600" />
              Recent Order History
            </h4>
            <button
              onClick={() => void onRefreshHistory()}
              className="text-xs font-semibold text-orange-600 hover:underline"
            >
              Refresh
            </button>
          </div>

          {loadingHistory ? (
            <p className="text-xs text-gray-400">Loading order history...</p>
          ) : orderHistory.length === 0 ? (
            <p className="text-xs text-gray-500 bg-gray-50 rounded-xl p-3">
              No past orders found for this profile yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {orderHistory.map((ord) => (
                <button
                  key={ord.id}
                  onClick={() => {
                    setAutoSim(false);
                    onChangeOrderId(ord.id);
                    void onTrack(ord.id);
                  }}
                  className="w-full text-left p-3 rounded-xl border hover:border-orange-300 hover:bg-orange-50/40 transition flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-gray-500 truncate">
                      {ord.id}
                    </p>
                    <p className="text-xs font-semibold text-gray-800 truncate mt-0.5">
                      {ord.items?.map((i) => `${i.name} ×${i.quantity}`).join(", ")}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-800">
                      {ord.status}
                    </span>
                    <p className="text-xs font-bold text-gray-900 mt-1">
                      ₹{ord.total}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
