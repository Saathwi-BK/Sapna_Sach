# Sapna Sach backend

- `build_grow/` Part 2 (this code). API list: [build_grow/docs/API.md](build_grow/docs/API.md)
- `shared/` database connection, login token, `shops` table, `getContactPhone`. Changes need Part 2 and Part 3.
  `shop_stats` is created and written by Part 3; Part 2 only reads it.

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

## Accounts and setup (for Part 1)
- Anyone can create an account: `POST /auth/email/signup` {email, password, name?}, then `POST /auth/email/signin`.
  One account per email (409 `email_taken`). Passwords: 8+ characters, stored only as a scrypt hash.
  5 wrong passwords lock sign-in for 10 minutes. Phone OTP and Google sign-in still work.
- Emails are not verified yet (no email service), so email accounts are never admins. Admins sign in by phone.
  There is no "forgot password" until an email service is added.
- After sign-up, `GET /me/setup` lists the steps (language, basics, skills, shop, area, payment, phone,
  verification), which are done, and `nextStep`. Optional steps can be skipped with `PUT /me/setup/:step`.
- `GET /today` returns `{tasks:[{key, route, title, done}]}` (max 3) inside the usual `{data}` envelope.
  Part 1's mockApi reads `remote.tasks`; it should read `remote.data.tasks` from this server.

## Agreed with Part 3 (18 Dec 2026)
- `shop_stats`: Part 3 owns and creates it (Prisma). Columns `shop_id` (text, = the seller's user id `shops."ownerId"`, as Part 3 writes it; `shops.id` also accepted),
  `response_time_avg` (minutes), `rating_avg` (0 to 5), `review_count`, `deals_done`, `offers_received`,
  `last_active`. Part 2 only reads it; Shop Health uses profile data only until the table exists.
- `verificationLevel`: number 0 to 4. 0 none, 1 phone, 2 + live work, 3 + business proof, 4 + government ID.
- Login: Part 3 accepts the shared token (`shared/src/auth.ts`). Claims: `sub` user id, `role` `user`|`admin`,
  `iss` `sapna-sach`, HS256, 1 hour. Buyer or seller is not in the token: a user is the seller of a shop
  when `shops."ownerId"` equals their id.
- Push notifications: one system, Part 2's. Part 3 turns its own sender off.
- Phone for Call/WhatsApp: `getContactPhone(db, userId)` in `shared/src/contact.ts`. Returns the verified
  phone only if the owner turned on `showContact`; otherwise null.
- A deleted account leaves a scrubbed `shops` row with status `deleted`. Part 3 must hide it.
- Translate: POST `{text, fromLang, toLang}` returning `{ok, data}` (Part 3's route).
- Shared `shops` columns use camelCase names, so quote them in SQL: `"ownerId"`.
- Approximate location is the centre of a grid cell of about 1.1 km.

## Not finished or not connected
- Tried live on 18 Dec 2026 with a test Supabase project and Gemini: email and phone sign-in, shop
  from photo, voice to text, read aloud, Ad Maker, photo upload. Real SMS and Google sign-in not tried.
- When Gemini is busy (503) or slow, the main model is retried once and then backup models are used
  (`GEMINI_FALLBACK_MODELS`). On busy days AI replies can still take 30 to 60 seconds.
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
