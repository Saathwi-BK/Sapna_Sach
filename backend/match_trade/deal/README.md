# Deal and Trust Backend

The deal backend is a Node.js, TypeScript, and Express service for Sapna_Sach's trade and trust features.

## Requirements

- Node.js 20 or newer
- npm

## Run locally

From `backend/match_trade/deal/` in PowerShell:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Set `PORT` (defaults to `3000`) in `.env` if needed. `DATABASE_URL` is reserved for the PostgreSQL connection used by Prisma.
Set `CORS_ORIGINS` to a comma-separated allowlist of frontend origins, for
example `https://shop.example,https://admin.example`.
Shared Part 2 / Half A tables remain stubbed unless `USE_SHARED_TABLES=true`;
see [docs/shared-contract.md](./docs/shared-contract.md) for the read-only schema contract.
Set `TRANSLATION_PROVIDER=google` and `GOOGLE_TRANSLATE_API_KEY` to enable Google
Translate; `GOOGLE_TRANSLATE_API_URL` can override its endpoint. Without a key,
translation returns the original, privacy-masked text with an explicit error.
Outbound translation and LLM requests mask personal data, use a 10-second
timeout and one retry, and successful results are cached with a 50-request
per-user daily limit. `LLM_API_KEY` and `LLM_MODEL` enable the FAQ sales-agent
LLM; without them, it uses the local rule-based sales agent.

Apply the committed PostgreSQL migrations with:

```powershell
npm run db:migrate
```

Check liveness at `http://localhost:3000/api/trade/deal/health` and database
readiness at `http://localhost:3000/api/trade/deal/ready`.

The local container setup is in `docker-compose.yml`; set `POSTGRES_PASSWORD`
in the environment and run `docker compose up --build`. It applies migrations
before starting the service. See [docs/deploy.md](./docs/deploy.md) for variable
names and [docs/ci-example.yml](./docs/ci-example.yml) for a CI proposal.

Offer routes are under `/api/trade/deal`. Authentication uses the shared Part 2 token by default (`AUTH_MODE=jwt`, `AUTH_JWT_SECRET`, issuer `sapna-sach`, roles `user` and `admin`). The fake `Authorization: Bearer <userId>:buyer|seller|both|admin` login works only with `AUTH_MODE=stub` (tests and demos); see `docs/auth-contract.md`.
See [docs/auth-contract.md](./docs/auth-contract.md) for claims and role rules.
The seller accepts or rejects a buyer's offer. Phone details are withheld until
acceptance, then returned only to a deal participant through acceptance or the
participant-only `GET /offers/:id/contact` route.

Chats are created at `POST /api/trade/deal/chats` with a `participantUserId`
and exactly one `offerId` or `needId`. Participants send messages through
`POST /chats/:id/messages` and read them through `GET /chats/:id?limit=20&cursor=...`.
Messages in chats without an accepted offer have phone numbers, email addresses,
and recognized address formats masked before they are stored. Message POSTs
accept an `Idempotency-Key` header so client retries do not duplicate messages.
Readers control translation consent with
`PUT /chats/:id/translation-consent` and `{ "granted": true|false }`.
`GET /chats/:id?toLang=hi` includes the original and translated text only while
that reader's consent is active. `POST /translate` accepts `{ "text": "...",
"fromLang": "en", "toLang": "hi" }`; use `"auto"` for `fromLang` to let the
provider detect it. Translation failure returns the source text plus an error.

Either deal participant can confirm completion with `POST /deals/:id/done`;
both confirmations are required before the deal is done. Participants can then
submit one review per deal through `POST /reviews` and one rating (1-5) through
`POST /ratings`; both create requests require an `Idempotency-Key` header.
Reviews are listed with `GET /reviews/:shopId?limit=20&cursor=...`.
Review summaries and rule-based spam flags are provided by the trust service.
`shop_stats` is recalculated when offers arrive, messages are sent, deals finish,
reviews are added, or ratings are submitted. Response time is averaged in minutes
from offer response times and chat reply turns; shops averaging at most 60
minutes are labelled "usually replies within 1 hour".
`GET /trust/:shopId` combines the local verification stub, review summary,
average rating, and response-time label into a plain-language trust note.
`GET /notifications?limit=20&cursor=...` returns the signed-in user's safe event
notifications. New offers, accepted/rejected offers, chat messages, and reviews
create generic notifications; they do not include message or contact details.
`POST /notifications/subscribe` stores an HTTPS push endpoint and its keys for
later delivery. With VAPID configured, notifications are sent with a generic
title and `/notifications` link; expired subscriptions are removed. `npm run
push:keys` prints a new VAPID key pair to the terminal without saving it.
`GET /safety-tips` returns translation-ready safety-tip keys and English text.
Chat messages and offer text are checked for advance-payment requests, early
UPI/QR sharing, off-app contact, pressure, and early phone sharing. Non-low-risk
events are stored in `deal_risk_flags`; the sender and the offer/chat recipient
receive a short warning. `GET /offers/:id` is participant-only and includes any
stored safety warning.
Users can submit reports with `POST /reports` using an `Idempotency-Key`.
Admins use paginated `GET /admin/reports`, `PATCH /admin/reports/:id`, and
`GET /admin/flags`. Behaviour checks flag repeated high-risk messages,
advance-money requests, offer bursts, and multiple reports against one target
for review in `deal_flags`.
Deal participants can open disputes with `POST /disputes`, read and message
them through `GET /disputes/:id` and `POST /disputes/:id/messages`, and admins
can resolve them with `PATCH /admin/disputes/:id`. Suggested dispute steps are
rule-based and never recommend refunds or money transfers.
Sellers manage translated FAQ entries through the paginated `/seller-faq`
collection and its `PATCH`/`DELETE /seller-faq/:id` routes. Chat participants
can use `POST /sales-agent/:chatId` to get an FAQ-grounded reply and maintain
an order draft; unclear requests are handed to the seller. Contact details are
masked from FAQ answers and collected order details.
Buyers can create paginated B2B requests at `POST /b2b/requests`; sellers
respond with quotes at `POST /b2b/requests/:id/quotes`. Request owners can view
quotes and a ranked shortlist. `POST /b2b/quotes/:id/accept` creates a deal
and only then returns the supplier's phone number with an audit-log entry.
`GET /analytics/weekly` returns the signed-in user's weekly trade metrics and
`GET /impact` reports completed deals plus a commission-saved estimate. The
estimate uses `COMMISSION_SAVED_PERCENT` (default 10%). The server checks for
deals completed at least two days earlier every hour and queues generic
feedback notifications for both participants.
All POST requests that create offers, chats, messages, deals, reviews, ratings,
or subscriptions require `Idempotency-Key`; retries with the same key return the
original resource.

## Build and tests

```powershell
npm test
npm run build
npm start
```

Seed demo deal data after the schema has been applied:

```powershell
npm run db:seed
```

The seed uses demo user/shop IDs because the `users` and `shops` tables are
owned by other parts of the project and are intentionally not modified here.
The complete OpenAPI 3.1 document is at `docs/openapi.yaml`.

## Endpoint list

All routes below are under `/api/trade/deal`. Protected routes use
`Authorization: Bearer <token>`.

| Method | Path | Access / purpose |
| --- | --- | --- |
| GET | `/health` | Service health |
| GET | `/safety-tips` | Public, translation-ready safety tips |
| POST | `/offers` | Buyer creates an offer; requires `Idempotency-Key` |
| GET | `/offers/:id` | Offer participants read offer and safety warning |
| POST | `/offers/:id/accept` | Seller accepts; requires key and returns authorized contact |
| POST | `/offers/:id/reject` | Seller rejects |
| GET | `/offers/:id/contact` | Accepted-deal participants; audited |
| POST | `/chats` | Create participant chat; requires key |
| GET | `/chats/:id` | Participant-only paginated messages and consented translation |
| POST | `/chats/:id/messages` | Send message; requires key |
| PUT | `/chats/:id/translation-consent` | Set reader translation consent |
| POST | `/translate` | Translate privacy-masked text |
| POST | `/deals/:id/done` | Participant completion confirmation |
| POST | `/reviews` | Submit a review; requires key |
| GET | `/reviews/:shopId` | Paginated reviews |
| POST | `/ratings` | Submit a rating; requires key |
| GET | `/trust/:shopId` | Trust summary |
| GET | `/notifications` | Paginated current-user notifications |
| POST | `/notifications/subscribe` | Save push subscription; requires key |
| POST | `/reports` | Submit report; requires key |
| GET | `/admin/reports` | Admin-only paginated report queue |
| PATCH | `/admin/reports/:id` | Admin updates report status |
| GET | `/admin/flags` | Admin-only paginated behaviour flags |
| POST | `/disputes` | Deal participant opens dispute; requires key |
| GET | `/disputes/:id` | Participant/admin reads paginated dispute |
| POST | `/disputes/:id/messages` | Participant/admin writes message; requires key |
| PATCH | `/admin/disputes/:id` | Admin resolves dispute |
| GET | `/seller-faq` | Seller's paginated FAQ |
| POST | `/seller-faq` | Seller creates FAQ; requires key |
| PATCH | `/seller-faq/:id` | Seller updates FAQ |
| DELETE | `/seller-faq/:id` | Seller deletes FAQ |
| POST | `/sales-agent/:chatId` | FAQ-grounded reply and order draft; requires key |
| POST | `/b2b/requests` | Buyer creates request; requires key |
| GET | `/b2b/requests` | Paginated open requests |
| POST | `/b2b/requests/:id/quotes` | Seller submits quote; requires key |
| GET | `/b2b/requests/:id/quotes` | Paginated quotes for authorized parties |
| GET | `/b2b/requests/:id/shortlist` | Request owner reads ranked, paginated shortlist |
| POST | `/b2b/quotes/:id/accept` | Buyer accepts quote; requires key and returns authorized contact |
| GET | `/analytics/weekly` | Current user's weekly analytics |
| GET | `/impact` | Completed deals and commission estimate |

JSON body validation uses Zod. API errors use `{ "error": "CODE", "message": "Short explanation" }`;
requests are rate-limited per client IP and paginated lists accept `limit` and
`cursor` (limit defaults to 20 and is capped at 50).

## Demo

`npm run demo` plays a full buyer and seller story against your database and checks the phone-privacy rule at each step. See `docs/demo-script.md`.
