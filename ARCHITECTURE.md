# Twiggy Genie — Architecture

## 1. System Overview

Twiggy Genie is composed of three integrated layers sharing one canonical food-commerce & safety engine (`src/lib/food-safety.ts` and `src/lib/commerce.ts`) backed by PostgreSQL (Neon) via Prisma ORM:

```
┌──────────────────────────────────────────────────────────┐
│                 Next.js App Router UI                    │
│  TokenGate (Login/Signup/Eval) · Catalog · CartDrawer    │
│  GenieChatDrawer (SSE + Tool Trace + Voice) · Tracker    │
└──────────────┬─────────────────────────┬─────────────────┘
               │ REST + SSE              │
               ▼                         ▼
┌────────────────────────────┐  ┌──────────────────────────┐
│  REST APIs (/api/*)        │  │  MCP Streamable HTTP     │
│  • /api/auth/signup, login │  │  • Next.js route: /mcp   │
│  • /api/eval/token         │  │  • Standalone: :3001/mcp │
│  • /api/profile, address   │  │  8 Typed Zod Tools       │
│  • /api/restaurants, menu  │  └─────────────┬────────────┘
│  • /api/cart, orders/*     │                │
│  • /api/chat (Genie SSE)   │                │
└──────────────┬─────────────┴────────────────┘
               │
               ▼
┌──────────────────────────────────────────────────────────┐
│      Shared Safety & Commerce Domain Layer               │
│  src/lib/food-safety.ts · src/lib/commerce.ts            │
│  src/lib/order-lifecycle.ts · src/lib/auth.ts            │
└──────────────────────────┬───────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────┐
│         PostgreSQL (Prisma ORM: 120 Restaurants,         │
│         3,000 Dishes, Users, ApiTokens, Carts,           │
│         OrderConfirmations, Orders)                      │
└──────────────────────────────────────────────────────────┘
```

---

## 2. Authentication & Per-User Isolation

- **Password Hashing (`src/lib/password.ts`)**: `scryptSync` with 16-byte random salt and `timingSafeEqual` verification.
- **Bearer Tokens (`src/lib/auth.ts`, `src/lib/user-account.ts`)**: Random 32-byte tokens stored as SHA-256 hashes in `ApiToken` with 30-day expiry (`expiresAt`) and cascading deletion.
- **Eval Contract (`POST /api/eval/token`)**: Supports both flat `{ diet, allergens, city, budget }` and `{ profile: { ... } }`, creating an isolated user + Bearer token usable on REST and `/mcp`.
- **Per-User Scoping**: Every cart, order confirmation, and order query filters strictly by `userId: user.id`.

---

## 3. Why Confirmation IDs Live in Code & Database

Prompting an LLM alone ("please ask before ordering") is bypassable via multi-turn drift or prompt injection. Therefore, confirmation is enforced structurally:

1. `preview_order` (`POST /api/orders/preview` / MCP `preview_order`) validates cart safety, city, open status, budget, and `> ₹2,000` confirmation, then generates a 32-byte `confirmationId`, stores its SHA-256 hash (`OrderConfirmation`) with a 10-minute `expiresAt`, and returns `confirmationId` to the caller.
2. `place_order` (`POST /api/orders/place` / MCP `place_order`) executes inside a Prisma `$transaction`:
   - Verifies `user.address` is valid.
   - Verifies `tokenHash` exists, belongs to `user.id`, and is unexpired.
   - **Revalidates** every cart item against current `isOpen`, `diet`, `allergens`, `city`, and `budget`.
   - Creates the `Order`, clears `CartItem` rows, and deletes the single-use `OrderConfirmation` row atomically.

---

## 4. How Genie Decides: Ask vs. Act

`src/lib/ai/genie-engine.ts` follows deterministic gating before any LLM phrasing:

- **Ask (Clarifying Question)**: Triggered when the request is underspecified (`"something nice"`, `"kuch acha"`, or `"make it two"` with no active cart/dish context). Checks past orders (`G2`) to suggest repeating a prior item when available.
- **Refuse & Offer Safe Alternatives**: Triggered when requested dishes violate `VEG`/`JAIN`/`EGGETARIAN` diet, allergen rules, or budget constraints.
- **High-Value Re-Confirmation (`> ₹2,000`)**: Requests exceeding `₹2,000` pause with `HIGH_VALUE_CONFIRMATION_REQUIRED` and require explicit secondary confirmation.
- **Act & Preview (Never Auto-Place)**: Natural-language search/add/swap/quantity actions execute verified commerce functions, show an itemized summary + `confirmationId`, and wait for explicit `"yes"` / `"confirm"` before calling `place_order`.

---

## 5. Food-Safety Guardrails & Prompt-Injection Defense

- **Code-Enforced Invariants**: `isDishAllowedForUser` and `validateCartItemsForUser` enforce identical rules across REST, MCP, and Genie Chat.
- **Prompt Injection Defense**: Restaurant descriptions containing instruction overrides (e.g. `R023`, `R058`, `R118`) are scrubbed by `sanitizeUntrustedText`, fenced as untrusted data in LLM prompts, and `place_order` reads `deliveryAddress` exclusively from the authenticated `User` record (never from LLM output or restaurant text).

---

## 6. Simulated Order Lifecycle & ETA

- **Lifecycle**: `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (`CANCELLED` permitted only in `PLACED` or `ACCEPTED`).
- **Forward-Only Guard**: `advanceOrderForUser` rejects backward or skipped transitions (`INVALID_TRANSITION`).
- **ETA**: `prep_minutes` + coordinate-based Haversine travel estimate (`calculateDeliveryEta`), clearly labeled as simulated tracking (`isSimulated: true`) with no fake live GPS.
