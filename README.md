# Sapne Sach

**Your skill. Your dream. Your business.**

Sapne Sach is a voice-first micro-business Progressive Web App (PWA) built with React and Vite. It helps people turn everyday skills—baking, tailoring, weaving, pickle making, carpentry, and local services—into a small business and connect with nearby buyers and suppliers in **English, हिन्दी, தமிழ், and বাংলা**.

## Features

- **Voice & Photo-to-Shop:** Create a shareable shop page in under 90 seconds from a photo or voice description, with client-side photo enhancement (`PhotoImprover`) and automatic transliterated URL slugs (`/shop/:slug`).
- **Start My Business:** 5-tap business idea quiz, Leaflet + OpenStreetMap Area Scan, 8-step start plan with 30-day checklist, and curated official government portals (`Udyam`, `FSSAI FoSCoS`, `PM Vishwakarma`, `MUDRA`, `ONDC`, `Meesho`).
- **Promote & Share:** 6-template Canvas PNG Ad Maker (`1:1` and `9:16`), Share-ready QR Shop Card (`1080×1350` PNG + A5 print layout), and A4 Catalogue PDF export.
- **Talk to Find & Market:** Voice-first matching (max 3 sellers + New & Nearby), For Sale / Wanted boards, own-price offers with phone numbers masked until acceptance, Order Timeline tracking, and live translated chat with smart quick-reply chips.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Environment Variables

Create a `.env` file (optional) when connecting a live backend or custom domain:

- `VITE_SITE_URL` — Production origin without trailing slash (defaults to `src/config/site.js`).
- `VITE_API_BASE_URL` — Optional backend base URL for live endpoints (falls back to `src/lib/mockApi.js` when unset).
- `FIREBASE_PROJECT_ID` — Optional Firebase project ID used by `scripts/generate-discoverability.mjs` and `api/shop-meta.js` to include published non-demo seller slugs.

## Build & Verification

```bash
npm run build
npm run preview
```

`npm run build` automatically:
1. Verifies every `<img>` tag has an `alt` attribute (`scripts/check-alts.mjs`).
2. Builds production bundles with `sourcemap: false` and route/locale code splitting.
3. Prerenders public HTML routes and `/404.html` (`scripts/prerender.mjs`).
4. Generates `sitemap.xml`, `robots.txt`, and `llms.txt` (`scripts/generate-discoverability.mjs`).

## Deployment (Vercel)

`vercel.json` configures clean URLs, legacy `/shop/:id` permanent redirects, SPA rewrites excluding static assets (`sitemap.xml`, `robots.txt`, `llms.txt`, favicons), long-lived immutable asset caching, and security headers (`COOP: same-origin-allow-popups`, `Permissions-Policy`, `X-Content-Type-Options`, `Referrer-Policy`).

Configure your canonical domain and optional contact fields in `src/config/site.js`.
