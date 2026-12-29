# Twiggy Genie — AI Food Commerce Platform

Twiggy Genie is a full-stack AI-powered food discovery, safety-checked ordering, and simulated delivery-tracking platform built with Next.js App Router, TypeScript, Tailwind CSS, PostgreSQL (Neon), Prisma ORM, and Streamable HTTP MCP.

---

## Core Architecture

- **Commerce Backend (`src/app/api/*`, `src/lib/commerce.ts`, `src/lib/food-safety.ts`)**: Auth (Sign Up, Log In, Profile, Eval Token), city-scoped restaurant search & menus with ETA, cart CRUD, expiring SHA-256 `OrderConfirmation` checkout, sequential order lifecycle simulator, and cancellation.
- **MCP Server (`/mcp` & `:3001/mcp`)**:
  - Built directly into Next.js App Router at `POST /mcp` (`src/app/mcp/route.ts`) using `WebStandardStreamableHTTPServerTransport` AND runnable standalone at `http://localhost:3001/mcp` (`npm run mcp`, `src/mcp/server.ts`).
  - Exposes all 8 required tools with Zod schemas and per-user Bearer token authentication:
    `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- **Genie AI Web App (`src/components/GenieChatDrawer.tsx`, `src/lib/ai/`)**: Streaming SSE replies, visible tool-call trace, Hinglish & English support, multi-turn edits (`"make it two"`, `"swap ... less spicy"`), clarifying questions, order preview confirmation, and optional Web Speech voice input/output.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system diagrams, confirmation ID design, and guardrail details.

---

---

Live URL: https://twiggy-genie-delta-two.vercel.app

---

## Getting a Test Token (Required Contract)

`POST /api/eval/token` creates a fresh isolated user with the requested profile and returns a Bearer token usable across REST APIs and `/mcp`:

```bash
curl -X POST http://localhost:3000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Response:
```json
{
  "success": true,
  "userId": "...",
  "token": "<bearer-token>",
  "tokenType": "Bearer"
}
```

Standard user accounts are also supported via `POST /api/auth/signup`, `POST /api/auth/login`, and `GET/PATCH /api/profile`.

---

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure `.env`**:
   - `DATABASE_URL` — PostgreSQL connection string.
   - Optional AI keys for LLM phrasing in Genie Chat (runs in transparent deterministic tool-orchestration mode if omitted):
     - `OPENAI_API_KEY` (optional `OPENAI_MODEL`, default `gpt-4o-mini`)
     - or `GEMINI_API_KEY` (optional `GEMINI_MODEL`, default `gemini-2.0-flash`)
3. **Database migrations & seed (`120` restaurants, `3,000` dishes)**:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   npx tsx prisma/import-data.ts
   ```
4. **Run Next.js app + `/mcp` (`http://localhost:3000`)**:
   ```bash
   npm run dev
   ```
5. **Optional standalone MCP server (`http://localhost:3001/mcp`)**:
   ```bash
   npm run mcp
   ```

---

## Verification & Evaluation

- **Static & Unit Checks**:
  ```bash
  npx tsc --noEmit
  npm run lint
  npx prisma validate
  npm test
  npx next build --webpack
  ```
- **MCP Client E2E Verification**:
  ```powershell
  $env:TWIGGY_TOKEN = "<your-bearer-token>"
  # Optional: $env:MCP_URL = "http://localhost:3000/mcp" (defaults to http://localhost:3001/mcp)
  npm run mcp:test
  ```
- **25+ Intent Evaluation (`data/intents.json`)**:
  ```bash
  npm run eval
  ```
  *Note: `npm run eval` and live DB integration tests require an active PostgreSQL connection (run on your machine or CI with `DATABASE_URL` reachable; offline sandbox runs skip live DB checks rather than fabricating metrics).*
