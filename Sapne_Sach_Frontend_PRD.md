# Sapne Sach: Frontend PRD

**Version:** 1.0 (Hackathon 2026) · **Owner:** Frontend · **Source:** Sapne Sach Combined Product Plan
**Tagline:** Your skill. Your dream. Your business.

---

## 1. Overview

Sapne Sach turns a skill into a business, then matches that business with the right customers and suppliers, in the person's own language, by voice. This PRD covers the **frontend only**: screens, UX, design system, components, state, i18n, accessibility and build order. Backend/AI behaviour is referenced only where the UI depends on it.

### 1.1 Frontend goals
1. A first-time, low-literacy user can create a shop in **under 90 seconds** using only voice and a photo.
2. Every screen works in the user's language, readable aloud, with **one primary action per screen**.
3. The demo story (Section 12) runs end to end on a mid-range Android phone with no layout bugs.
4. UI feels warm, trustworthy and fast. It should not feel like a "government form" or an English-first marketplace.

### 1.2 Non-goals (Phase 2)
Escrow checkout UI, scheduled auto-posting, WhatsApp auto-reply, group buying, skill exchange, mentor connect, micro-learning videos, impact dashboard, dispute helper, dark mode.

### 1.3 Decisions already made
| Decision | Choice |
|---|---|
| Visual mood | Warm and friendly |
| Colours | Saffron + deep indigo on cream |
| Output format | Markdown |

### 1.4 Suggested defaults (you skipped the UI specifics question, so these are my recommendations; tell me to change any)
- **Mobile-first** (360 px base), PWA now, Capacitor Android later. Desktop is a centred 480 px column with a side illustration, good enough for judges on a laptop.
- **Bottom tab bar** with 5 tabs.
- **Floating mic button** on every main screen (voice-first promise).
- **Light mode only** for the hackathon.
- **Illustrations** (flat, warm, friendly) for onboarding and empty states; real photos only for user-uploaded products.

---

## 2. Users and their UI needs

| User | Primary need | UI implication |
|---|---|---|
| **Dreamer** (skill, no business) | "Where do I begin?" | Guided, step-by-step journey, progress tracker, reassuring tone |
| **Seller** (home/small business) | Shop, ads, buyers | Photo/voice-first shop creation, one-tap ad, simple inbox |
| **Buyer** | Find the right seller fast | Talk-to-find, only 2–3 results, translated chat |
| **Supplier** | Get matched with sellers | Simple request cards, quote reply |

One account can switch **role mode** (Seller / Buyer / Dreamer) via the profile tab. Dreamer is the default for new users with no shop.

---

## 3. Design principles (UX rules)

1. **Voice and photo before forms.** Typing is the fallback, never the default.
2. **One next step at a time.** Each screen has one big primary button. Advanced options stay behind "More".
3. **Match, don't catalogue.** Show a maximum of 3 results with a reason ("Why this match?"), never infinite lists.
4. **Honest AI.** AI output carries a small "AI suggestion" tag. Guesses are labelled ("This is an estimate"). The UI never promises income.
5. **Read aloud everywhere.** Every card of text has a speaker icon.
6. **Icons plus words.** No icon-only buttons for key actions.
7. **Fair to new sellers.** "New and Nearby" is visually first-class, not hidden.
8. **Labelled demo data.** A visible "Demo data" chip on all sample content.
9. **Forgiving.** Always show loading, empty, error and offline states in the user's language with a retry.

---

## 4. Design system

### 4.1 Colour palette

| Token | Hex | Use |
|---|---|---|
| `--saffron-500` | `#F59E0B` | Primary buttons, mic button, highlights (dreams, energy) |
| `--saffron-600` | `#D97706` | Primary pressed/hover |
| `--saffron-100` | `#FEF3C7` | Soft highlights, badges, selected tiles |
| `--indigo-700` | `#3730A3` | Headings, links, trust elements, secondary buttons |
| `--indigo-900` | `#1E1B4B` | Text on saffron, strong text |
| `--indigo-50` | `#EEF2FF` | Info panels, AI suggestion backgrounds |
| `--cream-50` | `#FFF8EC` | App background |
| `--white` | `#FFFFFF` | Cards |
| `--ink-700` | `#374151` | Body text |
| `--ink-500` | `#6B7280` | Secondary text (large sizes only) |
| `--line` | `#E8DFCC` | Borders and dividers (warm grey) |
| `--success` | `#16A34A` / bg `#DCFCE7` | Accepted offers, verified, completed steps |
| `--warning` | `#B45309` / bg `#FEF3C7` | Estimates, "check this link" |
| `--danger` | `#DC2626` / bg `#FEE2E2` | Errors, reject |
| `--founding` | gradient `#F59E0B → #F97316` | Founding Seller badge |

**Contrast rule:** text on saffron buttons is `--indigo-900` (not white). All body text must meet WCAG AA (4.5:1). Indigo-700 on cream and on white passes comfortably.

### 4.2 Typography
- **Headings:** *Baloo 2* (friendly, covers Devanagari, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Odia and Latin).
- **Body:** *Noto Sans* with the matching script family loaded **only for the chosen language** (lazy-load fonts, `font-display: swap`).
- Scale (mobile): Display 28/36 · H1 24/32 · H2 20/28 · Body 17/26 (large by default) · Caption 14/20. Indic scripts need extra line height, so use **line-height ≥ 1.6** for body.
- Minimum tap-text size 16 px. Accessibility mode scales root font by 1.25×.

### 4.3 Spacing, shape, elevation
- 4 px base grid: 4, 8, 12, 16, 24, 32, 48.
- Screen side padding 16 px. Card padding 16 px. Card gap 12 px.
- Radius: buttons 16 px, cards 20 px, chips full pill, bottom sheet 28 px top corners.
- Shadows (warm): card `0 2px 8px rgba(120,80,20,.08)`, sheet `0 -8px 24px rgba(30,27,75,.12)`.
- Minimum touch target **48 × 48 px**; primary buttons are 56 px tall, full width.

### 4.4 Iconography and illustration
- Icon set: Lucide (outline, 2 px stroke) plus a few custom emoji-style category icons (cake, saree, tools, pickle jar).
- Illustrations: flat, warm, rounded, featuring saffron, indigo and cream. Characters are everyday people (baker, weaver, carpenter, tailor) with diverse and rural/urban representation. Used on: welcome, empty states, success moments, start-plan steps.
- Motion: 150–250 ms ease-out. A gentle confetti/spark on "shop created" and "offer accepted". Respect `prefers-reduced-motion`.

### 4.5 Core components

| Component | Spec |
|---|---|
| **PrimaryButton** | Saffron, 56 px, indigo-900 text, icon + label, loading spinner state |
| **SecondaryButton** | Indigo-700 outline, same size |
| **MicButton** | 64 px circle, saffron, pulsing ring while recording, live waveform, tap to start / tap to stop, shows transcript in real time |
| **SpeakButton** | Small speaker icon on any text card; plays text-to-speech; highlights the current sentence |
| **LanguageTile** | Big tile showing the language **in its own script** ("தமிழ்", "हिन्दी", "বাংলা", "English") |
| **BottomTabBar** | 5 tabs, icon + label, active tab in indigo with a saffron dot |
| **StepCard / ChecklistItem** | Number, title, "Why?" line, status (todo / doing / done), tick animation |
| **ListingCard** | Photo 4:3, title, price, city, seller chip, language chips |
| **SellerMatchCard** | Seller photo, name, "Why this match" (2 reasons with icons), distance, price range, Chat button |
| **NewAndNearbyCard** | SellerMatchCard plus saffron ribbon, "Founding Seller" badge and "Launch window: 5 days left" |
| **AIChip / AIBox** | Indigo-50 box with a sparkle icon, "AI suggestion" label, speak button, "Is this right?" edit control |
| **ChatBubble** | Translated text large, original text smaller below (tap to show), speak button |
| **OfferSheet** | Bottom sheet: price stepper, note, send; accept / reject buttons for the other side |
| **TrustedLinkCard** | Site/scheme name, what it's for, "Open official site" button, "Checked on <date>" |
| **EmptyState** | Illustration, one sentence, one button |
| **Toast / InlineError** | Plain-language message in chosen language, retry button |
| **DemoDataChip** | Small grey pill "Demo data" |
| **SkeletonLoader** | Shimmer shapes matching the card being loaded |

---

## 5. Information architecture and navigation

### 5.1 Bottom tabs (5)

| Tab | Icon | Contains |
|---|---|---|
| **Home** | House | Next-step card, journey progress, quick actions, New and Nearby |
| **Start** | Rocket | Quiz, Area Scan, start plan, trusted sites (Module 2) |
| **Match** | Sparkle-search (centre, raised) | Talk-to-find, event bundle, suppliers (Modules 4, 7) |
| **Market** | Store | For Sale + Wanted boards, offers, chats (Modules 5, 6) |
| **Me** | User | Shop, ads, profile, language, helper, health score (Modules 1, 3, 8) |

The **AI Helper** is a floating chat/mic button available on Home, Start and Me.

### 5.2 Routes

```
/welcome                  language tiles + Google sign-in
/onboarding/profile       voice skill profile
/onboarding/shop          photo / voice to shop
/home
/start                    hub
/start/quiz
/start/area-scan
/start/plan
/start/plan/:stepId
/match                    talk to find
/match/results
/match/event-bundle
/match/supplier
/market                   tabs: For Sale | Wanted | Offers
/market/listing/:id
/market/wanted/new
/chat/:threadId
/me
/me/shop                  my shop page (editable)
/shop/:sellerId           public shop page (shareable link)
/me/ads                   Ad Maker
/me/ads/festival
/me/social-setup
/me/health                health score + growth tips
/helper                   AI helper chat
/settings                 language, accessibility, sign-out
```

---

## 6. Global UX behaviour

### 6.1 Voice
- Browser SpeechRecognition (Web Speech API) with language code from the selected language; Sarvam AI later via the same `useVoice()` hook (swap in one place).
- Every `MicButton` shows: idle → listening (waveform, live text) → "Is this right?" confirm/edit → submit.
- Fallback when unsupported or permission denied: friendly message plus a text field with the same flow. Never block the user.
- Text-to-speech: `speechSynthesis` with the chosen language voice. If the voice is missing, hide the speaker and show nothing broken.

### 6.2 Languages (i18n)
- Languages for the demo: **English, हिन्दी, தமிழ், বাংলা** (fully tested). Architecture supports more (Telugu, Marathi, Kannada, Malayalam, Gujarati).
- All UI strings in `locales/<lang>.json`; no hard-coded strings. Keys named by screen (`home.nextStep.title`).
- Language chosen **first**, before sign-in. Change any time in Me → Settings.
- Layout must tolerate 40% longer strings; no fixed-width buttons or truncating labels.
- AI-generated content stored with its language code; chat shows translation to viewer's language.

### 6.3 Accessibility mode
Toggle in welcome and settings: root font 1.25×, high-contrast borders, simplified home (only 3 big actions), voice-first prompts auto-read on screen entry. Also: semantic HTML, focus rings in indigo, aria-labels in chosen language, screen-reader friendly live regions for AI loading, minimum AA contrast.

### 6.4 Loading, empty, error, offline
| State | Pattern |
|---|---|
| AI loading (2–8 s) | Friendly animated illustration + rotating status text ("Reading your photo…", "Finding sellers near you…"); never a blank screen |
| Empty | Illustration + one-line explanation + one action |
| Error | Plain sentence, "Try again" and "Type instead" options |
| AI failure / rate limit | Auto-retry through backup model (handled by backend); UI shows "Taking longer than usual…" after 8 s, with a retry |
| Offline | Top banner "No internet. Your changes are saved and will send later" for drafts; read-only cached shop page |

### 6.5 Trust and honesty UI
- "AI suggestion" tag on all generated content.
- Estimates show a "This is a guess" tag (Area Scan, Smart Price Helper, health score).
- Trusted links come only from the `trustedSites` collection. The UI never renders a free-text URL from the AI.
- Phone numbers are masked until an offer is accepted ("Phone shared after acceptance").

---

## 7. Screen specifications

Priority key: **P0** = working with real AI in demo · **P1** = simple version · **P2** = roadmap slide only (not built).

### Module 1: Join and Profile

#### 7.1 Welcome / Language / Sign-in (P0)
- Full-screen cream background, small illustrated hero (baker, weaver, carpenter, tailor).
- Wordmark "Sapne Sach" with subtitle "Your skill. Your dream. Your business." (translated).
- Language grid of 2×N big tiles in native script. First tap selects and immediately re-renders UI in that language, and the app **speaks a short welcome** in that language.
- Accessibility toggle ("Bigger text and voice help").
- "Continue with Google" button (white, Google mark), below it the text "We never post for you".
- **Acceptance:** language change updates all visible text with no reload; tap targets ≥ 48 px; works at 360 px width.

#### 7.2 Skill-first voice profile (P0)
- Conversational stepper, one question per screen, each read aloud: "What work can you do?", "How much do you charge?", "What problem do you face?", "Where are you (city)?".
- MicButton centre, text field secondary, skill suggestion chips (stitching, cooking, carpentry…).
- Final screen shows an AIBox summary: "Here is what we understood" with edit buttons per field.
- Progress dots (4). Back and skip allowed.
- **Acceptance:** whole flow completable with voice only; all answers editable before saving.

#### 7.3 Photo-to-shop / Voice-to-shop (P0)
- Two huge buttons: **📷 Take a photo** and **🎤 Tell us about it**. Both go into the same result screen.
- Camera/gallery upload with client-side image compression (max ~1280 px, ≤ 400 KB) before upload.
- Processing screen with animated steps ("Reading photo → Writing title → Suggesting price").
- Result screen: editable **draft listing** (photo, title, category, price, description, language), "AI suggestion" tag, **Looks good, create my shop** primary button.
- On success: confetti, "Your shop is ready", options **View shop** / **Make an ad**.
- **Acceptance:** from photo to shop in ≤ 90 s on 4G; every AI field editable; failure falls back to manual entry.

#### 7.4 Brand kit and Shop page (P0)
- Shop page (public at `/shop/:sellerId`, shareable): cover image, logo, shop name, one-line story, location, language chips, "Founding Seller" badge if applicable, listings grid, reviews summary, sticky bottom bar with **Call** and **WhatsApp** buttons.
- Brand kit editor: shop name, auto-suggested logo (initial + colour), colour theme picker (6 palettes derived from saffron/indigo family), story text (voice or type).
- Share button: copy link, share via WhatsApp (Web Share API).
- **Acceptance:** public page loads without sign-in; Call and WhatsApp buttons use `tel:` and `https://wa.me/`.

### Module 2: Start My Business

#### 7.5 Start hub (P0)
Cards: **What should I start?** (quiz), **Check my area** (Area Scan), **My start plan** (progress ring), **Trusted sites and schemes**.

#### 7.6 "What should I start?" quiz (P1)
- 5 single-tap questions with big illustrated option cards (skills, budget range, time per day, city, who will buy).
- Result: 3 ranked idea cards (rank badge, name, why it fits, expected effort level, "Check my area" and "Make a plan" buttons). Labelled "AI suggestion, not a promise".

#### 7.7 Area Scan (P1)
- Step 1: location permission explainer screen (illustrated) with "Use my location" and "Type my area".
- Step 2: map (Leaflet + OpenStreetMap tiles) with customer-type pins (saffron) and competitor pins (indigo), radius selector (500 m / 1 km / 2 km).
- Summary strip: "Customers nearby: ~X · Similar shops: Y" and an AIBox with advice and the label "This is a helpful guess. We can't know crowds, income or rent."
- **Acceptance:** map renders on mobile; fallback to list if map tiles fail.

#### 7.8 Start plan (P0)
- Top: progress ring ("3 of 8 steps done") and estimated start cost range.
- Vertical stepper of **StepCards**: each has number, title, why it matters, cost, time, and **TrustedLinkCard(s)** (e.g. Udyam → FSSAI → WhatsApp Business → Sapne Sach shop → Meesho for a pickle maker).
- Step detail sheet: checklist of sub-tasks, "Read aloud", "Open official site", "Mark done".
- 30-day checklist view toggle (Week 1–4).
- Completed step triggers a small celebration and the next step highlights.
- **Acceptance:** every link comes from the trusted list; each step can be marked done and persists; the plan reads aloud.

#### 7.9 Trusted sites list (P0)
Grouped list (Free registration, Government help, Sell online, Bulk buyers, Handmade abroad, Services, Free promotion) with "Best for" chips. Each item shows a "Verify before use" hint (schemes change).

### Module 3: Promote

#### 7.10 Ad Maker (P0)
- Pick a product (from listings) → generate: **poster**, **WhatsApp message**, **caption + hashtags**, **reel script**.
- Result screen has tabs: Poster | WhatsApp | Caption | Reel.
- Poster rendered in browser canvas with product photo, name, price, shop name, brand colours and a template picker (4 templates). Editable text overlay.
- Actions: **Share** (Web Share API with the image), Download, Copy text, Speak.
- Language selector on the result (ad language may differ from UI language).
- **Acceptance:** poster export is a real PNG; Share opens the native sheet; Tamil/Hindi/Bengali text renders correctly in the canvas (fonts loaded before drawing).

#### 7.11 Festival and season planner (P1)
Horizontal date cards of upcoming festivals with a "Make offer" button that pre-fills Ad Maker with an offer text suggestion.

#### 7.12 Social setup guide (P1)
Cards for WhatsApp Business, Instagram, Facebook, Google Business Profile. Each opens a step-by-step slide viewer (screenshot-style illustrations, "Copy bio" button with pre-written text, speak button). Disclaimer: "You create the account yourself; we guide and write the text."

### Module 4: Match (the brain)

#### 7.13 Talk to find (P0)
- Large centred MicButton with prompt "Tell us what you need" and example chips ("Eggless cake for 20 people, Saturday").
- After speech: **understanding card** showing extracted details (item, quantity, date, budget, city, language) as editable chips, with the confirm button **Find sellers**.
- Results: **max 3 SellerMatchCards** each with "Why this match" (e.g. near you, within budget, speaks Hindi), price range, rating if any, **Chat** and **Make an offer** buttons. One result can be a NewAndNearbyCard.
- **Acceptance:** results screen never shows more than 3 sellers plus 1 New and Nearby; each card explains the match.

#### 7.14 New and Nearby (P0)
Ribbon card with launch-window countdown, Founding Seller badge, "New seller near you" label. Appears in match results, on Home, and in the Market tab. Never more than 1–2 per week per buyer (backend rotation; UI just renders what it gets).

#### 7.15 Event bundle builder (P1)
Input "Wedding for 100" (voice/text) → bundle result with categories (caterer, sound, decoration, photographer), one SellerMatchCard compact row per category with swap button, and a **combined quote** card at the bottom ("Estimated total: ₹X to ₹Y · estimate"). **Send request to all** button.

### Module 5: Market and Orders

#### 7.16 Market tab: For Sale and Wanted (P0)
- Segmented control: **For Sale | Wanted | My Offers**.
- For Sale: 2-column grid of ListingCards with category chips (horizontal scroll), "Near me" sort.
- Wanted: list of buyer need cards (title, budget, city, deadline, offer count). **Post what you need** floating button (voice or typed).
- Listing detail: image carousel, price, description, seller card, **Chat** and **Make an offer** buttons.

#### 7.17 Own-price offers (P0)
- OfferSheet: price stepper with the listed price shown, optional note, **Send offer**.
- Seller side: offer card with **Accept** (green) and **Reject** (outlined) buttons and a counter-offer option.
- States: pending, accepted, rejected, countered, expired, shown as colour-coded chips.
- On accept: success celebration; the phone number and **WhatsApp** button unlock ("Phone shared now").
- **Acceptance:** phone number is not in the DOM until acceptance.

#### 7.18 Payments with escrow (P2)
Not built. A roadmap slide only. If shown in demo, mark clearly as **Simulated**.

### Module 6: Talk and Sell

#### 7.19 Live translation chat (P0)
- Thread list (avatar, last message in the viewer's language, unread dot).
- Chat view: each message shows translated text big, original small and collapsible; flag showing the original language; speak button per message.
- Composer: text field plus MicButton; "Sending in: हिन्दी → தமிழ்" indicator at top.
- Offer cards inline in the chat (from 7.17).
- Typing/translating indicator ("Translating…") rather than a delay with no feedback.
- **Acceptance:** two accounts in different languages can chat live; each reads in their own language.

#### 7.20 Sales agent (P0 in demo if time permits)
- Messages from the agent are tagged **Auto-reply by assistant** and the seller can **Take over** with one button. Unusual requests show a "Needs seller" banner.

### Module 7: Suppliers and B2B

#### 7.21 Supplier match (P1)
- Seller form (voice or text): "50 cake boxes by Friday" → extracted chips (item, quantity, deadline, budget).
- Results: 3 supplier cards (quote range, delivery time, distance, "Why this match"), **Compare** view (side-by-side table with the best option marked), **Request quote** button. Replies in the demo are labelled **Simulated**.

### Module 8: Grow and Trust

#### 7.22 AI Helper chat (P0)
- Floating button opens a full-height chat sheet. Suggested question chips ("How do I price my cake?", "Which scheme can I apply for?").
- Replies are read-aloud-ready, short, with TrustedLinkCards where relevant. Voice input default.

#### 7.23 Smart price helper (P1)
Card inside listing editing: nearby price range bar, cost calculator (materials, time, packaging → suggested price), "This is a guess" tag.

#### 7.24 Health score and growth coach (P1)
Circular score (0–100) with 4 small factors (profile complete, photos, replies, orders). Below: 1–2 weekly tip cards with a "Do it now" shortcut. Language is encouraging, never judgemental.

#### 7.25 Reviews and trust check (P1)
Star summary, AI review summary box ("Buyers like… Buyers mention…"), verified badge, review list. Write review: stars plus voice/text.

#### 7.26 Home screen (P0)
Order (top → bottom):
1. Greeting in language ("Namaste, Lakshmi") with speaker button.
2. **Next step card** (single most important action, saffron, large).
3. Journey progress strip (Start → Shop → Promote → First customer).
4. Quick actions (4 round icon buttons: Make ad, Find a seller, Post a need, Ask helper).
5. **New and Nearby** carousel.
6. Seasonal/festival banner.

---

## 8. Key user flows

### Flow A: Seller (Lakshmi)
Welcome → Tamil → Google → voice profile → photo + voice → draft listing → shop created → Make ad → Share on WhatsApp.

### Flow B: Buyer
Language Hindi → speaks need → confirm chips → 3 results (one New and Nearby) → Chat (translated) → Make offer → seller accepts → WhatsApp unlocked.

### Flow C: Supplier match
Seller taps "Need supplies" → speaks "50 cake boxes by Friday" → 3 supplier cards → compare → request quote (simulated reply).

### Flow D: Dreamer (Ravi)
"I want to start a business" → quiz → Area Scan → pick idea → Start plan with trusted schemes → first customers promise (New and Nearby when shop is created).

---

## 9. Technical requirements (frontend)

| Area | Choice |
|---|---|
| Framework | React + Vite, JavaScript (TypeScript optional if time allows) |
| Routing | React Router |
| Styling | CSS variables from Section 4 in `styles.css` plus CSS Modules or Tailwind configured with the same tokens (pick one; team consensus on Day 1) |
| State | React Context for auth, language, accessibility; TanStack Query (or simple hooks) for data; local component state otherwise |
| Backend | Firebase Auth (Google), Firestore, Vercel serverless functions for AI calls (keys never in the client) |
| i18n | Lightweight custom `i18n.js` or `react-i18next`; JSON per language |
| Voice | `useVoice()` hook (SpeechRecognition + speechSynthesis), swappable for Sarvam AI |
| Maps | Leaflet + OpenStreetMap |
| Poster | Canvas API (fonts preloaded via `document.fonts.load`) |
| PWA | Manifest (name, icons, saffron theme colour), service worker for shell caching |
| Icons | Lucide React |

### 9.1 Suggested folder structure
```
src/
  app/            App.jsx, routes, providers
  components/     ui/ (Button, Card, Chip, Sheet, Toast), voice/ (MicButton, SpeakButton),
                  cards/ (ListingCard, SellerMatchCard, NewAndNearbyCard, StepCard…)
  features/
    onboarding/   welcome, profile, photoToShop
    start/        quiz, areaScan, plan
    promote/      adMaker, festival, socialSetup
    match/        talkToFind, eventBundle, supplier
    market/       listings, wanted, offers
    chat/         threads, translation, salesAgent
    grow/         helper, priceHelper, health, reviews
  hooks/          useVoice, useAuth, useLanguage, useAI
  lib/            firebase.js, api.js, image.js
  locales/        en.json, hi.json, ta.json, bn.json
  styles/         tokens.css, global.css
```
(`i18n.js`, `styles.css`, `App.jsx` are shared files: talk before changing.)

### 9.2 Shared data contract (agree on Day 1 morning)
```
Listing  { id, sellerId, title, category, price, photoUrl, description,
           city, lat, lng, language, createdAt, isDemo }
Seller   { id, name, shopName, city, lat, lng, languages[], categories[],
           isNew, foundingUntil, brandColors, story, phone(hidden), isDemo }
Need     { id, buyerId, text, extracted{item,qty,date,budget,city,language}, createdAt }
Offer    { id, listingId|needId, fromId, toId, price, note, status, createdAt }
Message  { id, threadId, fromId, originalText, originalLang, translations{lang:text}, createdAt }
```

### 9.3 Performance budget
- First load JS ≤ 250 KB gzipped for the shell; route-level code splitting (map, canvas, chat lazy-loaded).
- Fonts: only the active script subset, preloaded; images compressed and lazy-loaded.
- Largest Contentful Paint ≤ 2.5 s on a mid-range phone with 4G.
- Skeleton shown within 100 ms for any async view.

### 9.4 Browser/device support
Chrome on Android (primary), Safari iOS, Chrome desktop. Note: Web Speech API support is weaker on iOS Safari and Firefox, so the typed fallback must work everywhere.

### 9.5 Security and privacy (UI side)
No API keys in the client. Phone numbers hidden until acceptance. Location only after explicit permission with a plain-language reason. Clear "Demo data" labels.

---

## 10. Build order and priorities (3 days)

| Day | Frontend focus |
|---|---|
| **1** | Design tokens + base components (Button, Card, Chip, Sheet, MicButton, SpeakButton), i18n setup with 4 languages, Welcome + Sign-in, rename to Sapne Sach (title, logo, manifest), shop page upgrade, Ad Maker step 1 |
| **2** | Photo/voice-to-shop UI, voice profile, Start plan UI, quiz, Area Scan UI, Ad Maker poster, festival planner, social guide, translation chat, wanted board polish |
| **3** | Talk-to-find results, New and Nearby, sales agent UI, event bundle, supplier match, reviews, demo data labels, bug fixes on 2–3 phones, polish and rehearsal |

**If behind on Day 2 night, keep these polished:** photo-to-shop (A4), start plan (A6), talk-to-find (A11), New and Nearby (A12), Ad Maker text (B3), translation chat (B7), wanted board + offers (B9). Everything else becomes simple or roadmap.

---

## 11. Acceptance criteria (definition of done)

1. All P0 screens work in **English, Hindi, Tamil, Bengali** with no overflowing or clipped text.
2. Every P0 flow can be completed **by voice** (with typed fallback).
3. Every state exists for P0 screens: loading, empty, error.
4. Tested on at least 2–3 real phones (360–414 px wide) and one desktop browser.
5. Lighthouse mobile: Performance ≥ 80, Accessibility ≥ 90.
6. No hard-coded strings; no AI-generated URLs outside the trusted list.
7. Demo data is labelled; simulated features (payments, supplier replies) are labelled "Simulated".
8. Demo story (Section 12) can be run start to finish 3 times in a row without a crash.

---

## 12. Demo flow (UI checkpoints, about 3 minutes)

| # | Screen sequence | Wow moment to polish |
|---|---|---|
| 1 | Welcome (Tamil) → Google → photo + voice → shop created | Shop appears in ~1 minute with confetti |
| 2 | Make ad → poster + WhatsApp text in Tamil → Share | One-tap native share |
| 3 | Hindi buyer speaks "eggless cake for 20 people, Saturday" → 3 sellers with New and Nearby card | Understanding chips appear live |
| 4 | Translation chat → price offer → accept | Both sides read their own language |
| 5 | Supplier match for "50 cake boxes" (Simulated) | Side-by-side compare |
| 6 | Ravi: quiz → Area Scan → start plan with trusted schemes | Map + checklist with official links |

**Pitch line on the splash/closing slide:** "Sapne means dreams, sach means true."

---

## 13. Risks and mitigations (frontend)

| Risk | Mitigation |
|---|---|
| Speech recognition fails or is unsupported | Always show a typed fallback; test on the demo phone beforehand |
| Indic fonts missing in canvas posters | Preload with `document.fonts.load()` before drawing; test each language |
| AI slow or rate-limited | Skeletons, friendly progress text, retry button, pre-recorded backup demo video |
| Too many screens for 3 days | Strict P0/P1/P2 levels; reuse components; simple versions for P1 |
| Layout breaks in longer languages | Flexible layouts; test Tamil and Hindi early on Day 1 |
| Shared file conflicts (`i18n.js`, `styles.css`, `App.jsx`) | Agree changes first; keep feature-specific styles in feature folders |

---

## 14. Open questions

1. Final logo/wordmark: should I design a simple wordmark (saffron sun-seed icon plus "Sapne Sach") for you?
2. Do you want the optional **desktop layout** (side illustration) or phone-width only for the demo?
3. Is Tailwind acceptable, or should styling stay in plain CSS (matches the starter code)?
4. Any must-have languages beyond English, Hindi, Tamil, Bengali for the demo?
5. Do you have existing starter-code screens that must keep their current structure?
