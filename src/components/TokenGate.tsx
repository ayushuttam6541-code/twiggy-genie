"use client";

import { useState } from "react";
import { Sparkles, ShieldCheck, KeyRound, UserPlus, LogIn } from "lucide-react";

type AuthMode = "login" | "signup" | "eval";

type TokenGateProps = {
  cities: string[];
  message: string;
  onSaveToken: (token: string) => void;
  onCreateDemoToken: (profile: {
    city: string;
    diet: string;
    budget: number;
    allergens: string[];
    address?: string;
  }) => Promise<void>;
  onSignup: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    diet: string;
    budget: number;
    allergens: string[];
    address: string;
  }) => Promise<void>;
  onLogin: (payload: { email: string; password: string }) => Promise<void>;
  loading: boolean;
};

const ALLERGEN_OPTIONS = [
  "peanut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
  "tree_nut",
];

export function TokenGate({
  cities,
  message,
  onSaveToken,
  onCreateDemoToken,
  onSignup,
  onLogin,
  loading,
}: TokenGateProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [tokenInput, setTokenInput] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [city, setCity] = useState(cities[0] || "Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [budget, setBudget] = useState(1000);
  const [address, setAddress] = useState("");
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);

  function toggleAllergen(item: string) {
    setSelectedAllergens((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#fffaf4] via-orange-50/40 to-amber-50/50 flex items-center justify-center p-6 text-gray-900">
      <div className="bg-white rounded-3xl p-7 sm:p-8 shadow-xl max-w-lg w-full border border-orange-100">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-12 w-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-black text-orange-600 tracking-tight">
              Twiggy Genie
            </h1>
            <p className="text-sm text-gray-500">
              AI-powered food commerce with strict dietary safety
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-orange-50 p-1 rounded-2xl mb-5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition ${
              mode === "login"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <LogIn size={14} /> Log In
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition ${
              mode === "signup"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <UserPlus size={14} /> Sign Up
          </button>
          <button
            type="button"
            onClick={() => setMode("eval")}
            className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition ${
              mode === "eval"
                ? "bg-white text-orange-600 shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <KeyRound size={14} /> Eval Token
          </button>
        </div>

        {message && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 text-sm">
            {message}
          </div>
        )}

        {mode === "login" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onLogin({ email, password });
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-xs font-bold text-gray-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border rounded-xl p-3 mt-1 text-sm outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border rounded-xl p-3 mt-1 text-sm outline-none focus:border-orange-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white p-3 rounded-xl font-bold transition shadow-sm disabled:opacity-50"
            >
              {loading ? "Logging in..." : "Log In →"}
            </button>
            <p className="text-xs text-gray-500 text-center pt-1">
              New here? Switch to{" "}
              <button
                type="button"
                onClick={() => setMode("signup")}
                className="text-orange-600 font-bold hover:underline"
              >
                Sign Up
              </button>{" "}
              or{" "}
              <button
                type="button"
                onClick={() => setMode("eval")}
                className="text-orange-600 font-bold hover:underline"
              >
                Quick Eval Token
              </button>
            </p>
          </form>
        )}

        {mode === "signup" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSignup({
                name,
                email,
                password,
                city,
                diet,
                budget,
                allergens: selectedAllergens,
                address,
              });
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="border rounded-xl p-2.5 text-sm outline-none focus:border-orange-500"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="border rounded-xl p-2.5 text-sm outline-none focus:border-orange-500"
              />
            </div>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full border rounded-xl p-2.5 text-sm outline-none focus:border-orange-500"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label="City"
                className="border rounded-xl p-2.5 text-sm bg-white"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                aria-label="Diet"
                className="border rounded-xl p-2.5 text-sm bg-white"
              >
                <option value="veg">Veg</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Veg</option>
              </select>
              <input
                type="number"
                min={100}
                step={100}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value) || 500)}
                className="border rounded-xl p-2.5 text-sm"
                placeholder="Budget (₹)"
              />
            </div>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Delivery address (e.g. 12 MG Road, Indiranagar)"
              className="w-full border rounded-xl p-2.5 text-sm outline-none focus:border-orange-500"
            />
            <div>
              <p className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                <ShieldCheck size={13} className="text-orange-600" />
                Allergen restrictions (optional)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((item) => {
                  const active = selectedAllergens.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAllergen(item)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                        active
                          ? "bg-orange-500 text-white border-orange-500"
                          : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white p-3 rounded-xl font-bold transition shadow-sm disabled:opacity-50"
            >
              {loading ? "Creating account..." : "Create Account & Enter →"}
            </button>
          </form>
        )}

        {mode === "eval" && (
          <div>
            <label className="text-sm font-bold text-gray-700">
              Paste your evaluation Bearer token
            </label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Bearer token"
              className="w-full border rounded-xl p-3 mt-2 mb-3 outline-none focus:border-orange-500 text-sm"
            />
            <button
              onClick={() => {
                const trimmed = tokenInput.trim();
                if (trimmed) onSaveToken(trimmed);
              }}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white p-3 rounded-xl font-bold transition shadow-sm"
            >
              Enter with Token →
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-gray-400">
              <span className="flex-1 h-px bg-gray-200" />
              OR GENERATE A TEST TOKEN
              <span className="flex-1 h-px bg-gray-200" />
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label="City"
                className="border rounded-xl p-2.5 text-sm bg-white"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                aria-label="Diet"
                className="border rounded-xl p-2.5 text-sm bg-white"
              >
                <option value="veg">Veg</option>
                <option value="jain">Jain</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Veg</option>
              </select>
              <input
                type="number"
                min={100}
                step={100}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value) || 500)}
                className="border rounded-xl p-2.5 text-sm"
                placeholder="Budget (₹)"
              />
            </div>

            <div className="mb-3">
              <p className="text-xs font-semibold text-gray-600 mb-1.5 flex items-center gap-1">
                <ShieldCheck size={13} className="text-orange-600" />
                Allergen restrictions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGEN_OPTIONS.map((item) => {
                  const active = selectedAllergens.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleAllergen(item)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                        active
                          ? "bg-orange-500 text-white border-orange-500"
                          : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Delivery address (optional)"
              className="w-full border rounded-xl p-2.5 text-sm mb-3 outline-none focus:border-orange-500"
            />

            <button
              onClick={() =>
                void onCreateDemoToken({
                  city,
                  diet,
                  budget,
                  allergens: selectedAllergens,
                  address: address.trim() || undefined,
                })
              }
              disabled={loading}
              className="w-full border border-orange-500 text-orange-600 hover:bg-orange-50 p-3 rounded-xl font-bold text-sm transition disabled:opacity-50"
            >
              {loading ? "Creating token..." : "Generate Eval Bearer Token"}
            </button>
          </div>
        )}

        <p className="text-xs text-gray-400 mt-4 text-center">
          Your session token is stored locally in this browser.
        </p>
      </div>
    </main>
  );
}
