# Sapna Sach backend

- `build_grow/` Part 2 (this code). API list: [build_grow/docs/API.md](build_grow/docs/API.md)
- `shared/` database connection, login token, `shops` and `shop_stats` tables. Changes need Part 2 and Part 3.

## For Part 1: stub mode (no keys or database)
    cd backend && npm install
    STUB_MODE=true npm start        # http://localhost:4000/api/build

## Real setup
1. `cp .env.example .env` and fill it in. Never commit `.env`.
2. In Supabase Storage create bucket `build-public` (public) and `build-private` (private).
3. `npm run migrate` (use a test Supabase project first).
4. `npm run dev`. Checks: `npm test`, `npm run typecheck`, `npm run docs`.

Without `GEMINI_API_KEY`, AI replies are fixed samples marked `sample: true`.
In development without Supabase storage keys, uploads stay in memory and their links do not open.
After first setup an admin (ADMIN_PHONES) must check and activate trusted sources and enter festival dates.

## Team must agree (these are PROPOSALS in the code)
- `verificationLevel`: 0 none, 1 phone, 2 + live work, 3 + business proof, 4 + government ID.
- `shop_stats.responseTimeAvg` is in minutes; `ratingAvg` is 0 to 5.
- Shared columns use the plan's camelCase names, so quote them in SQL: `"ownerId"`.
- A deleted account leaves a scrubbed `shops` row with status `deleted`. Part 3 must hide it.
- Translate endpoint: POST `{text, from, to}` returns `{data:{text}}`; Part 3 must accept an admin token.
- Phone on the public shop page (feature 6 Call/WhatsApp) shows only if the owner sets `showContact`.
  Confirm this fits Part 3's rule of sharing numbers only after an accepted offer.
- Approximate location is the centre of a grid cell of about 1.1 km.

## Not finished or not connected
- Gemini, real SMS, Supabase and Google sign-in have not been tried against the live services.
- Government ID check (53): returns 503. Needs a licensed provider.
- Business proof (52): AI reads the document, a free offline check catches wrong GST/Udyam/FSSAI
  numbers (GST check digit included), and an admin checks it. No government portal integration.
- Auto-posting (16, Phase 2): nothing is auto-posted. Approved posts create a reminder at the
  scheduled time and the owner shares in one tap (WhatsApp link, or copy text for other apps).
- Posters and logos are SVG; PNG export is not built. Check Indian-script rendering on phones.
- Notifications: in-app always; Web Push when VAPID keys are set. Part 1's service worker must
  handle the `push` event (payload `{title, body, url}`) and call `PushManager.subscribe` with
  `GET /push/public-key`. Not tried on real phones. On iPhone push needs the app installed.
- Rate limits are per server process. A daily AI limit (per user and total, last 24 hours) refuses
  paid Gemini calls with 429 `ai_daily_limit`; admins see usage at `GET /admin/ai-usage`.
  Also set a budget alert in Google Cloud billing.
- Personal-data masking is pattern based. Photos and audio go to Gemini unmasked.
- Videos are not AI-checked; a person reviews all live work proof.
- Not deployed.
