"use client";

import { useState } from "react";
import {
  Sparkles,
  Send,
  Wrench,
  Plus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Mic,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  ChatUiMessage,
  OrderPreview,
  SuggestedChatDish,
  ToolTraceItem,
} from "@/components/types";

type PendingChatState = {
  confirmationId?: string;
  highValuePending?: boolean;
  lastDishIds?: string[];
  lastRestaurantId?: string;
};

type GenieChatDrawerProps = {
  open: boolean;
  token: string;
  onClose: () => void;
  onAddDish: (dishId: string, dishName: string) => Promise<void>;
  onCartOrOrderChanged: () => Promise<void>;
  onOrderPlaced: (orderId: string, total: number) => void;
};

const QUICK_PROMPTS = [
  "Mujhe ₹300 ke andar paneer order karna hai.",
  "Peanut allergy hai, safe food suggest karo.",
  "Ek Jain-friendly dinner suggest karo.",
  "Mera cart dikhao.",
  "Meri delivery track karo.",
];

export function GenieChatDrawer({
  open,
  token,
  onClose,
  onAddDish,
  onCartOrOrderChanged,
  onOrderPlaced,
}: GenieChatDrawerProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [pendingState, setPendingState] = useState<PendingChatState>({});
  const [openTraceIds, setOpenTraceIds] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatUiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Namaste! Main Genie hoon ✨ Hinglish ya English mein batayein — jaise 'Mujhe ₹300 ke andar paneer order karna hai' ya 'Mera cart dikhao'. Main aapki diet, allergens aur budget strictly check karke hi order karunga.",
    },
  ]);

  if (!open) return null;

  async function sendChatMessage(rawText?: string) {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatUiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };

    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatUiMessage = {
      id: assistantId,
      role: "assistant",
      text: "",
      traces: [],
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.text,
    }));

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    if (!rawText) setInput("");
    setSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          pendingState,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Chat request failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;
          const payload = JSON.parse(line.slice(6)) as {
            type: "trace" | "delta" | "done";
            trace?: ToolTraceItem;
            delta?: string;
            result?: {
              reply: string;
              traces: ToolTraceItem[];
              suggestedDishes: SuggestedChatDish[];
              preview?: OrderPreview;
              placedOrder?: { orderId: string; total: number };
              pendingState: PendingChatState;
              provider: ChatUiMessage["provider"];
            };
          };

          if (payload.type === "trace" && payload.trace) {
            const tr = payload.trace;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, traces: [...(m.traces ?? []), tr] }
                  : m
              )
            );
          } else if (payload.type === "delta" && payload.delta) {
            const chunk = payload.delta;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + chunk } : m
              )
            );
          } else if (payload.type === "done" && payload.result) {
            const res = payload.result;
            setPendingState(res.pendingState ?? {});
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      text: res.reply,
                      traces: res.traces,
                      suggestedDishes: res.suggestedDishes,
                      preview: res.preview,
                      provider: res.provider,
                    }
                  : m
              )
            );
            if (res.placedOrder) {
              onOrderPlaced(res.placedOrder.orderId, res.placedOrder.total);
            }
            if (voiceOutput && typeof window !== "undefined" && "speechSynthesis" in window) {
              const utter = new SpeechSynthesisUtterance(res.reply);
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(utter);
            }
            await onCartOrOrderChanged();
          }
        }
      }
    } catch (error) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text:
                  error instanceof Error
                    ? error.message
                    : "Kuch error aaya, kripya dobara try karein.",
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  }

  function startVoiceInput() {
    if (typeof window === "undefined") return;
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    rec.lang = "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) setInput(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-lg h-full flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b flex items-center justify-between bg-gradient-to-r from-orange-500 to-amber-500 text-white">
          <div className="flex items-center gap-2.5">
            <div className="bg-white/20 p-2 rounded-xl">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="font-black text-lg leading-tight">Genie AI</h2>
              <p className="text-xs text-white/90">
                Hinglish &amp; English · Tool-traced ordering
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVoiceOutput((v) => !v)}
              title={voiceOutput ? "Mute voice replies" : "Speak Genie replies"}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition"
            >
              {voiceOutput ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              onClick={onClose}
              className="text-white/90 hover:text-white font-bold text-lg"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b bg-orange-50/60 flex gap-2 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              onClick={() => void sendChatMessage(q)}
              disabled={sending}
              className="whitespace-nowrap text-xs font-semibold bg-white border border-orange-200 text-orange-800 px-3 py-1.5 rounded-full hover:bg-orange-100 transition disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#fffaf4]/60">
          {messages.map((msg) => {
            const tracesOpen = Boolean(openTraceIds[msg.id]);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3.5 text-sm whitespace-pre-wrap leading-relaxed ${
                    msg.role === "user"
                      ? "bg-orange-500 text-white rounded-br-sm"
                      : "bg-white border border-orange-100 text-gray-800 shadow-sm rounded-bl-sm"
                  }`}
                >
                  {msg.text || (sending ? "Thinking..." : "")}
                </div>

                {msg.traces && msg.traces.length > 0 && (
                  <div className="mt-1.5 max-w-[88%] w-full">
                    <button
                      onClick={() =>
                        setOpenTraceIds((prev) => ({
                          ...prev,
                          [msg.id]: !prev[msg.id],
                        }))
                      }
                      className="text-[11px] font-semibold text-gray-500 hover:text-orange-600 flex items-center gap-1"
                    >
                      <Wrench size={11} />
                      {msg.traces.length} tool call(s)
                      {tracesOpen ? (
                        <ChevronUp size={12} />
                      ) : (
                        <ChevronDown size={12} />
                      )}
                    </button>
                    {tracesOpen && (
                      <div className="mt-1 space-y-1 bg-gray-900 text-gray-100 rounded-xl p-2.5 text-[11px] font-mono">
                        {msg.traces.map((t, idx) => (
                          <div key={idx} className="border-b border-gray-800 pb-1 last:border-none last:pb-0">
                            <span
                              className={
                                t.status === "ok"
                                  ? "text-emerald-400"
                                  : "text-red-400"
                              }
                            >
                              {t.tool}
                            </span>{" "}
                            <span className="text-gray-400">
                              ({t.durationMs}ms)
                            </span>
                            <div className="text-gray-300">{t.summary}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {msg.suggestedDishes && msg.suggestedDishes.length > 0 && (
                  <div className="mt-2 grid grid-cols-1 gap-2 max-w-[88%] w-full">
                    {msg.suggestedDishes.map((dish) => (
                      <div
                        key={dish.id}
                        className="bg-white border border-orange-100 rounded-xl p-3 flex items-center justify-between gap-3 shadow-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-gray-900 truncate">
                            {dish.name}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {dish.restaurantName} · ₹{dish.price} · ⭐{" "}
                            {dish.rating}
                          </p>
                        </div>
                        <button
                          onClick={() => void onAddDish(dish.id, dish.name)}
                          className="shrink-0 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition"
                        >
                          <Plus size={13} /> Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {msg.preview && pendingState.confirmationId === msg.preview.confirmationId && (
                  <div className="mt-2 max-w-[88%] w-full bg-orange-50 border border-orange-200 rounded-xl p-3 space-y-2">
                    <p className="text-xs font-bold text-orange-950">
                      Order Summary Ready · Total ₹{msg.preview.total}
                    </p>
                    <button
                      onClick={() => void sendChatMessage("Yes, confirm order")}
                      disabled={sending}
                      className="w-full bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-2 rounded-lg flex items-center justify-center gap-1.5 transition"
                    >
                      <CheckCircle2 size={14} /> Confirm &amp; Place Order
                    </button>
                  </div>
                )}

                {msg.provider && (
                  <span className="mt-1 text-[10px] text-gray-400 flex items-center gap-1">
                    <Cpu size={10} />
                    {msg.provider.provider} ({msg.provider.model}) ·{" "}
                    {msg.provider.latencyMs}ms
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendChatMessage();
          }}
          className="p-3 border-t bg-white flex gap-2 items-center"
        >
          <button
            type="button"
            onClick={startVoiceInput}
            title="Voice input (en-IN / Hinglish)"
            className={`p-2.5 rounded-xl border transition ${
              listening
                ? "bg-red-50 border-red-300 text-red-600 animate-pulse"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            <Mic size={18} />
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Genie in Hinglish or English..."
            className="flex-1 border rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="bg-orange-500 hover:bg-orange-600 text-white p-2.5 rounded-xl transition disabled:opacity-40"
          >
            <Send size={18} />
          </button>
        </form>
      </aside>
    </div>
  );
}
