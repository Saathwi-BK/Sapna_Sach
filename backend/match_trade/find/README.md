# Half A: Find and Match (backend + AI)

Part 3 of Sapna_Sach, Half A. Helps people **find** each other: nearby search, matching, boards, maps and alerts.
Everything lives in `backend/match_trade/find/`, routes are under `/api/trade/find`, and tables start with `find_`.

Stack: Node 22, TypeScript, Express, Zod, PostgreSQL + PostGIS (plain SQL via `pg`), node-cron.
Matching is rule-based first (as planned). An LLM is used only for `extractNeed`, and only if `ANTHROPIC_API_KEY` is set.

## Run it

```bash
cd backend/match_trade/find
npm install
cp .env.example .env          # then set DATABASE_URL and JWT_SECRET (export them, or use your own env loader)
npm run migrate:dev           # local only: also creates stand-in shops and deal_deals tables
npm run seed                  # 60 sample sellers in 3 areas, ~150 listings; prints test tokens if JWT_SECRET is set
npm run dev                   # http://localhost:4100/api/trade/find/health
```

**Stub API for Part 1 (week 1):** `STUB_MODE=true npm run dev` serves fixed sample responses for every endpoint, with no login or database.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (all run in CI on a PostGIS database).

## Login
Send `Authorization: Bearer <token>`. HS256 token signed with `JWT_SECRET`, claims: `sub` (user id), `role` (`buyer`, `seller`, `admin`), `shopId` (sellers).
Make a test token: `JWT_SECRET=... npm run token -- seller_101 seller shop_101`.

## Endpoints
| Feature | Endpoint |
|---|---|
| Wanted board (22), needs | `POST/GET /needs`, `GET/PATCH/DELETE /needs/:id` (`GET /needs?scope=nearby` for sellers) |
| For Sale board (21) | `POST/GET /listings`, `PATCH/DELETE /listings/:id`, `PUT /shop-location` |
| Talk to find (18) | `POST /talk-to-find` |
| Matching agent (17, 68) | `GET /matches/:needId` (max 5, default 3; `?refresh=true` recomputes) |
| New and Nearby (19) | `GET /new-and-nearby` |
| Maps (43, 44, 45) | `GET /map/sellers`, `/map/competitors`, `/map/launches` |
| Nearby suppliers (46) | `GET /nearby/suppliers` |
| Price range (48), price helper (31) | `GET /prices/range` (add `&price=500` for the explanation) |
| Area Scan (8) | `GET /area-scan` |
| Event bundle (20) | `POST /event-bundles`, `GET /event-bundles/:id` |
| Custom orders (24) | `POST/GET /custom-orders`, `GET/PATCH/DELETE /custom-orders/:id`, `POST /custom-orders/:id/responses` |
| Group buying (29) | `POST /group-buys`, `GET /group-buys`, `POST /group-buys/:id/join` |
| Notify me (57) | `POST/GET /alerts`, `DELETE /alerts/:id` |
| Favourites and reorder (56) | `POST/GET /favourites`, `DELETE /favourites/:shopId`, `GET /favourites/:shopId/reorder` |
| Notifications | `GET /notifications`, `POST /notifications/read` |

AI functions are in `src/ai/`: `extractNeed`, `scoreMatches`, `splitEventRequest`, `summariseArea`, `explainPrice`, `matchAlerts`, `maskPersonalData` (plus `pickNewAndNearby` and `suggestSuppliers`).

## Rules this code follows
- **Shared tables:** Half A writes `find_needs` and `find_listings` with exactly the agreed fields. Extra data lives in `find_need_meta` / `find_listing_meta`. Half A only **reads** `deal_deals` (to show a need as closed and for reorder) and Part 2's `shops`. Nothing is imported from `deal/`.
- **Closed need:** a need is closed when `deal_deals` has an `accepted` or `done` deal for it. Half A never writes that.
- **Privacy (70):** phone numbers, emails and chat links are masked in text before it is stored. Shop locations are stored rounded to about 100 m. Distances are returned rounded. No contact details are ever returned (Half B shares phone numbers after acceptance). Price ranges hide seller names and need at least 3 listings.
- **Honest AI (69):** AI-made results carry `aiGenerated: true`; extraction says `source: rules|llm`; price and event estimates are labelled as guesses when data is thin.
- **No payments (71):** group buying only records people and quantities.
- **Match, not catalogue (68):** match endpoints return at most 5 results (default 3).

## Assumptions to confirm with the team (Part 2 and Half B)
1. `shops` has: `id`, `owner_id`, `name`, `category`, `kind` (`retail` or `supplier`), `languages text[]`, `tags text[]`, `created_at`. `dev/001_stubs_for_local_dev.sql` shows the exact shape. If Part 2 differs, change the queries in `src/services/matching.ts` and `src/routes/*.ts`.
2. `deal_deals` has: `id`, `need_id`, `listing_id`, `buyer_id`, `seller_id` (the seller's **user** id, matching `shops.owner_id`), `price`, `status`, `created_at`.
3. User ids and shop ids are text. Need, listing and group ids are UUIDs.
4. The login token claims listed above.

## Not done yet
- Push delivery (Firebase Cloud Messaging): notifications are stored and read via `GET /notifications`.
- Image upload: listings store HTTPS image URLs; the upload itself is Part 2's flow.
- Embeddings (pgvector) for matching: planned for later.
- The LLM call in `src/llm.ts` has not been run against the live API (no key was available when this was written); without a key the rule-based path is used.
