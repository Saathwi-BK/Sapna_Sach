# Half A: Find and Match (backend + AI)

Part 3 of Sapna_Sach, Half A. Helps people **find** each other: nearby search, matching, boards, maps and alerts.
Everything lives in `backend/match_trade/find/`, routes are under `/api/trade/find`, and tables start with `find_`.

Stack: Node 22, TypeScript, Express, Zod, PostgreSQL + PostGIS (plain SQL via `pg`), node-cron.
Matching is rule-based first (as planned). An LLM is used only for `extractNeed`, and only if `ANTHROPIC_API_KEY` is set.

## Run it

```bash
cd backend/match_trade/find
npm install
cp .env.example .env          # then set DATABASE_URL and AUTH_JWT_SECRET (export them, or use your own env loader)
npm run migrate:dev           # local only: also creates stand-in shops and deal_deals tables
npm run seed                  # 60 sample sellers in 3 areas, ~150 listings; prints test tokens if AUTH_JWT_SECRET is set
npm run dev                   # http://localhost:4100/api/trade/find/health
```

**Stub API for Part 1 (week 1):** `STUB_MODE=true npm run dev` serves fixed sample responses for every endpoint, with no login or database.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (all run in CI on a PostGIS database).

## Login
Send `Authorization: Bearer <token>`. This is **Part 2's login token** (`backend/shared/src/auth.ts`):
HS256 signed with `AUTH_JWT_SECRET` (same value as Part 2), issuer `sapna-sach`, claims `sub` (user id) and
`role` (`user` or `admin`). There is no buyer/seller role and no `shopId` in the token: a user is a **seller**
when they own a published shop (`shops."ownerId"` = `sub`), found by `requireSeller`.
Make a test token: `AUTH_JWT_SECRET=... npm run token -- <user uuid> [user|admin]`.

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

## Shared tables (checked 19 Dec 2026)
1. **Part 2 `shops`** (agreed): uuid ids, camelCase columns (`"ownerId"`, `"createdAt"`, `status`, ...).
   Half A reads it only through the view **`find_shops`** (migration 002), which shows **published** shops
   with the column names Half A's queries use. Half A's own extras (`kind` retail/supplier, `tags`) are in
   `find_shop_profiles`. Run Part 2's migrations before Half A's.
2. **Half B `deal_deals`: NOT agreed yet.** Half A reads `need_id`, `listing_id`, `buyer_id`, `seller_id`,
   `status`. Half B's real table has `buyer_user_id`, `seller_user_id`, `accepted_at`, `done_at`, `offer_id`,
   `quote_id` and no link to a need or listing. Half A and Half B must agree how a deal points to a need,
   then change `OPEN_NEED_SQL` (`src/services/geo.ts`), `src/routes/personal.ts` and `src/routes/nearby.ts`.
   Until then `dev/` creates a stand-in table for local work only.
3. **Location:** `PUT /shop-location` stores the shop point rounded to about 100 m in `find_shop_locations`.
   Part 2 (feature 47) already stores an approximate point in `shops."approxLat"/"approxLng"` (about 1.1 km).
   The team should pick one, so a seller does not set a location twice.
4. Need, listing and group ids are UUIDs; user and shop ids are text (uuid strings).

## Not done yet
- Image upload: listings store HTTPS image URLs; the upload itself is Part 2's flow.
- Embeddings (pgvector) for matching: planned for later.
- Request understanding uses Gemini (`GEMINI_API_KEY`, same key as Part 2) or Claude (`ANTHROPIC_API_KEY`); without a key the rule-based path is used.

## Seller ids for Half B
Every object with a `shopId` in a Half A response also has `sellerUserId` (the shop owner's user id).
Half B's offers, chats, reviews and ratings use that user id, so the app passes `sellerUserId` to them.

## Push notifications
Every notification is saved in `find_notifications` and also written to Part 2's `build_notifications`.
Part 2 sends it as a phone/browser alert to users who turned push on. There is one push system for the app.
