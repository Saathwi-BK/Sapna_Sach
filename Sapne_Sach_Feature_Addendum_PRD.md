# Sapne Sach: Feature Addendum PRD (Frontend)

**Version:** 1.1 (addendum to Frontend PRD v1.0) · **Scope:** new features that raise polish, retention and demo impact
**Design system:** unchanged. Use the saffron + indigo + cream tokens, Baloo 2 / Noto Sans, 48 px touch targets and the component rules from PRD v1.0 Section 4.

---

## 1. Purpose and goals

The base plan covers the skill-to-first-customer journey. This addendum adds features that:
1. Make AI waits and key moments feel **fast, warm and trustworthy** (demo polish).
2. Give sellers a **reason to come back daily** (retention).
3. Make the **first customer** easier to reach by sharing shops on WhatsApp and offline (growth).

### 1.1 Priority levels
| Level | Meaning | Target |
|---|---|---|
| **P0** | Build in the 3-day window, polished | F1–F5 |
| **P1** | Build only if Day 2/3 has slack, simple version | F6–F13 |
| **P2** | Roadmap slide only | F14–F15 and the list in Section 9 |

### 1.2 Who builds what
| Tag | Meaning |
|---|---|
| **FE** | Frontend only (you) |
| **FE + BE** | Frontend needs a backend endpoint or data field from your teammate |
| **BE** | Backend only (pitch to teammate; listed for dependencies) |

---

## 2. Feature summary

| ID | Feature | Side | Priority | Effort | Demo impact |
|---|---|---|---|---|---|
| F1 | AI progress screen | FE | P0 | 3–4 h | High |
| F2 | Voice walkthrough and "Tap to hear" hints | FE | P0 | 3–4 h | High |
| F3 | Celebration moments | FE | P0 | 2 h | Medium |
| F4 | Share-ready shop card + QR code | FE | P0 | 4–5 h | High |
| F5 | Smart reply chips in chat | FE + BE | P0 | 4–5 h | High |
| F6 | Poster template gallery | FE | P1 | 4 h | Medium |
| F7 | Photo cleanup before listing | FE | P1 | 4–5 h | Medium |
| F8 | Installable PWA + offline shop page | FE | P1 | 3–4 h | Medium |
| F9 | Catalogue / price-list PDF | FE (+BE optional) | P1 | 3 h | Medium |
| F10 | Saved sellers and Reorder | FE + BE | P1 | 3–4 h | Low–Med |
| F11 | Order status tracker | FE + BE | P1 | 4–5 h | Medium |
| F12 | Seller "Today" card | FE + BE | P1 | 3–4 h | Medium |
| F13 | Voice review | FE + BE | P1 | 2–3 h | Low–Med |
| F14 | Voice order notebook ("Khata") | FE + BE | P2 | 1–1.5 days | High |
| F15 | Image-based search for buyers | FE + BE | P2 | 1 day | High |

---

## 3. P0 feature specs

### F1. AI progress screen (FE)

**Problem:** AI calls take 2–8 seconds. A blank spinner feels broken and hurts the "wow, it made my shop in a minute" moment.

**Solution:** A reusable `<AIProgress />` full-screen / sheet component that shows a friendly illustration and a sequence of labelled steps, advancing on a timer and snapping to "done" when the real response arrives.

**Where used:** photo/voice-to-shop, Ad Maker, talk-to-find, start plan, quiz, event bundle, supplier match, Area Scan advice.

**UX spec**
- Illustration at top (saffron/indigo, gently animated).
- 3–4 steps with a check animation as each completes. Text comes from i18n per flow, for example:
  - Photo-to-shop: "Looking at your photo" → "Writing the title" → "Suggesting a fair price" → "Building your shop".
  - Talk-to-find: "Understanding what you need" → "Looking nearby" → "Choosing the best 3".
- Steps are time-based estimates; they never go past the last step until the response arrives.
- After 8 s: add "Taking a little longer than usual…" and a **Try again** button. After a failure: show the error state with **Try again** and **Type instead**.
- Speak the first step aloud if the "voice help" setting is on.
- Respect `prefers-reduced-motion` (swap animation for static icons).

**API:** `<AIProgress steps={[...]} status="loading|success|error" onRetry={fn} />`.

**Acceptance**
- No AI flow shows a blank screen or bare spinner for more than 100 ms.
- Steps fit in Tamil and Hindi without truncation at 360 px width.
- Error and timeout states exist for every flow that uses it.

---

### F2. Voice walkthrough and "Tap to hear" hints (FE)

**Problem:** Low-literacy and first-time users may not know what a screen is for.

**Solution:** First-visit spoken explanation for each main screen, plus a persistent speaker affordance.

**UX spec**
- On first visit to Home, Start, Match, Market, Me, a bottom sheet offers: "Want me to explain this screen?" with **Yes, tell me** (plays 10–15 s audio via speech synthesis) and **Skip**.
- Remembers dismissal per screen in local storage (fallback: in-memory).
- Every `StepCard`, `AIBox` and result card has a `SpeakButton`; the active sentence is highlighted while reading.
- Global setting **Voice help**: on (auto-read prompts) / off (tap to hear only). Default on when Accessibility mode is on.
- Scripts live in `locales/<lang>.json` under `walkthrough.<screen>`.

**Acceptance**
- Works in English, Hindi, Tamil and Bengali. If the device lacks a voice for the language, the speaker button is hidden, with no error shown.
- Walkthrough never auto-plays more than once per screen.
- Speaking stops when the user navigates away.

---

### F3. Celebration moments (FE)

**Problem:** First-time sellers need emotional encouragement.

**Solution:** A `celebrate(type)` helper that triggers lightweight animations plus a short spoken or written message.

| Trigger | Effect | Message example |
|---|---|---|
| Shop created | Confetti burst + shop card pop-in | "Your shop is ready!" |
| Ad shared | Small sparkle on share button | "Your ad is on its way" |
| First offer accepted | Confetti + coin animation | "You got your first order!" |
| Plan step done | Tick animation + progress ring grows | "Step 3 of 8 done" |
| 5-star review received | Gold star shimmer | "A buyer loves your work" |

**Spec**
- Library: `canvas-confetti` (lazy-loaded, about 3 KB) or CSS-only fallback.
- Duration ≤ 2 s, non-blocking, never covers primary buttons.
- Disabled when `prefers-reduced-motion` is set (replace with a static badge).
- Messages are i18n strings and can be spoken when Voice help is on.

**Acceptance:** each trigger fires once per event; no performance drop on a mid-range Android phone.

---

### F4. Share-ready shop card + QR code (FE)

**Problem:** The product's first customers come through WhatsApp and word of mouth; sellers need a one-tap way to share and to put their shop on a physical poster or counter.

**Solution:** A "Share my shop" screen that generates a branded image card and a QR code to the public shop page.

**UX spec**
- Entry points: after shop creation, on Me → Shop, and in the Home quick actions.
- Screen shows a preview of the **Shop Card** (1080×1350 px, portrait): shop name, logo, tagline/story line, top product photo, price from, city, "Order on Sapne Sach" and a QR code. Uses the seller's brand colours.
- Buttons: **Share on WhatsApp** (Web Share API with image), **Download image**, **Copy link**, **Print QR** (A5 print layout).
- Language toggle for the card text (card language can differ from UI language).
- Footer text on card: "Made with Sapne Sach".

**Technical**
- QR via `qrcode` / `qrcode.react`, pointing at `https://<domain>/shop/:sellerId`.
- Card rendered to canvas or via `html-to-image`; wait for fonts (`document.fonts.ready`) so Indic text renders correctly.
- Web Share Level 2 for files; fallback to download if unsupported.

**Acceptance**
- QR scans correctly from a phone screen and from a printed A5 page.
- Tamil, Hindi, Bengali text renders correctly in the exported image.
- Public shop link opens without sign-in.

---

### F5. Smart reply chips in chat (FE + BE)

**Problem:** Typing replies in a second language is slow, even with translation.

**Solution:** After each incoming buyer message, show up to 3 tappable suggested replies in the seller's language; the translation to the buyer happens as usual.

**UX spec**
- Chips appear above the composer: e.g. "Yes, available", "Price is ₹600", "Can you share your address?".
- Tapping a chip **fills the composer** (does not auto-send) so the seller can edit; a second tap or **Send** sends it.
- Chip label shows the seller's language; a small "AI suggestion" tag on the chip row.
- Hidden while the seller is typing or when the last message is from the seller.
- Chips for pricing and availability use the seller's actual listing data (price, stock) when available.

**Backend dependency (teammate)**
```
POST /api/chat/suggest-replies
body: { threadId, lastMessages[3], sellerLanguage, listingContext? }
resp: { suggestions: [string, string, string] }   // max 3, max 60 chars each
```
Must respond in ≤ 3 s; the UI shows a skeleton chip row while waiting and silently hides on failure.

**Acceptance**
- Chips never auto-send.
- Failure to load never blocks typing or the mic.
- Works with long Tamil/Hindi chips (wrap onto two lines, max 2 lines).

---

## 4. P1 feature specs

### F6. Poster template gallery (FE)
- Ad Maker shows 6–8 poster templates (festival, discount, new arrival, handmade, food, service) as swipeable thumbnails with live preview using the real product.
- Controls: change text, toggle price, choose accent colour from brand kit, choose aspect ratio (1:1 for post, 9:16 for status).
- Export PNG, Share, Download.
- **Acceptance:** each template renders all 4 demo languages; export under 1 MB.

### F7. Photo cleanup before listing (FE)
- After taking or choosing a photo: **Auto-improve** toggle (brightness/contrast auto-levels), crop to 4:3, optional background blur using canvas filters.
- Before/after slider to compare, and **Use original** option.
- Compress to ≤ 400 KB before upload.
- Keep it simple; no heavy ML model in the client for the hackathon.
- **Acceptance:** works offline in the browser, no more than 1 s processing on a mid-range phone.

### F8. Installable PWA + offline shop page (FE)
- Manifest: name "Sapne Sach", saffron theme colour, 192/512 icons, maskable icon.
- Install prompt card on Home after the user's second visit ("Add to home screen"), with an illustration; dismissible.
- Service worker (`vite-plugin-pwa`): cache app shell, fonts and the user's own shop page; show an offline banner.
- Draft listings and messages queue locally and send when back online.
- **Acceptance:** Lighthouse PWA checks pass; shop page opens in airplane mode after one visit.

### F9. Catalogue / price-list PDF (FE, BE optional)
- Me → Shop → **Make my catalogue**: select products, choose layout (grid or list), add a cover with shop name and contact.
- Generate A4 PDF with `jsPDF` (or print stylesheet), including the QR from F4.
- Share via WhatsApp or download.
- **Acceptance:** fonts embedded correctly for Indic scripts; PDF under 3 MB for 20 products.

### F10. Saved sellers and Reorder (FE + BE)
- Heart icon on SellerMatchCard, ListingCard and shop page; **Saved** list in Me.
- After a completed order, **Order again** button prefilled with the previous item and quantity, ready to send as a new request or offer.
- **Backend:** `savedSellers` array per buyer; order history query.
- **Acceptance:** saved state persists across sessions; Reorder prefill is editable.

### F11. Order status tracker (FE + BE)
- Statuses: Placed → Accepted → Preparing → Ready → Delivered (or Cancelled).
- Buyer sees a vertical timeline with timestamps in the chat header and in an **Orders** list; seller updates status with one large button ("Mark as Preparing").
- Status change posts a system message in chat, translated into each user's language.
- **Backend:** `orders` collection with `status`, `statusHistory[]`; accepted offers create an order automatically.
- Payments are not part of this feature (simulated escrow stays Phase 2).
- **Acceptance:** status chips are colour-coded with text labels (not colour only).

### F12. Seller "Today" card (FE + BE)
- On Home, a single card: up to 3 tasks, such as "Reply to 2 messages", "Post your Diwali offer", "Add a photo of your best item".
- Each task has a **Do it** button that deep-links to the right screen; tasks complete automatically.
- Tied to the health score (completing tasks raises the score a little, shown as a gentle ring animation).
- **Backend:** simple rules endpoint `GET /api/today` returning tasks with route keys. Frontend fallback with static tasks if the endpoint is unavailable.
- **Acceptance:** tasks are never more than 3; copy is encouraging, never guilt-based.

### F13. Voice review (FE + BE)
- After an order is marked Delivered, the buyer sees **Rate and tell us** with 5 large stars and a MicButton.
- Review transcribed, translated for the seller, and included in the AI review summary.
- **Acceptance:** review can be submitted by stars only; voice is optional.

---

## 5. P2 specs (roadmap slide, do not build now)

### F14. Voice order notebook ("Khata")
Seller says "Ravi, 2 kg pickle, ₹600, pending" → parsed into customer, item, quantity, amount, status; list of orders and who owes what; monthly summary. Needs an AI parsing endpoint and a new `ledger` collection. Large daily-use value; target for post-hackathon.

### F15. Image-based search for buyers
Buyer uploads a reference photo ("a cake like this") → vision model extracts attributes → matching agent returns the top 3 sellers. Needs a vision call plus matching changes. High wow for the pitch if time allows after everything else.

---

## 6. New routes, components and files

### 6.1 Routes
```
/me/share                 F4 share-ready shop card + QR
/me/catalogue             F9 catalogue PDF
/me/saved                 F10 saved sellers
/orders                   F11 order list
/orders/:orderId          F11 order detail + status
/review/:orderId          F13 voice review
```

### 6.2 New shared components
| Component | Used by |
|---|---|
| `AIProgress` | F1 (all AI flows) |
| `WalkthroughSheet` | F2 |
| `useCelebrate()` hook + `<CelebrationLayer />` | F3 |
| `ShopCard` (canvas/HTML-to-image) + `QRBlock` | F4, F9 |
| `ReplyChips` | F5 |
| `TemplatePicker` | F6 |
| `PhotoImprover` (before/after slider) | F7 |
| `InstallPrompt` | F8 |
| `OrderTimeline` | F11 |
| `TodayCard` | F12 |

### 6.3 Suggested libraries
| Purpose | Library | Notes |
|---|---|---|
| Confetti | `canvas-confetti` | lazy-load |
| QR | `qrcode.react` | |
| Image export | `html-to-image` or canvas | preload fonts first |
| PDF | `jspdf` | embed Noto fonts for Indic text |
| PWA | `vite-plugin-pwa` | |

---

## 7. Data model additions (agree with backend early)

```
Seller    += { shareSlug, brandColors, tagline }
Buyer     += { savedSellers[] }
Order     { id, listingId|needId, buyerId, sellerId, item, qty, price,
            status, statusHistory[{status, at}], createdAt, isDemo }
Review    += { orderId, voiceTranscript?, originalLang }
Task      { key, route, titleKey, done }        // returned by /api/today
Message   += { type: "text"|"offer"|"system"|"order-status" }
```

### API contracts needed from backend
| Endpoint | Feature | Priority |
|---|---|---|
| `POST /api/chat/suggest-replies` | F5 | P0 |
| `GET /api/today` | F12 | P1 |
| `POST /api/orders` / `PATCH /api/orders/:id` | F11 | P1 |
| `POST/DELETE /api/saved/:sellerId` | F10 | P1 |

If an endpoint is not ready, the frontend ships a **mock service** (`lib/mockApi.js`) so UI work is never blocked. Mocked results must show the "Demo data" chip.

---

## 8. Cross-cutting requirements

- **i18n:** all new strings in `locales/*.json`; every new screen tested in English, Hindi, Tamil and Bengali.
- **Accessibility:** all new interactive items have 48 px targets, aria-labels in the chosen language and visible focus; animations respect reduced motion.
- **Honest AI:** suggested replies, templates text and tasks are tagged "AI suggestion" where generated.
- **Performance:** new libraries are lazy-loaded (confetti, QR, jsPDF, html-to-image); no addition to first-load JS larger than 15 KB gzipped.
- **Privacy:** shop card and QR only expose public shop data; phone number remains hidden until offer acceptance.

---

## 9. Build schedule (fits into the existing 3-day plan)

| Day | Add |
|---|---|
| **Day 1** | F3 celebration helper (2 h) and the `AIProgress` shell (F1) while building base components |
| **Day 2** | F1 wired into photo-to-shop, Ad Maker and talk-to-find; F4 share card + QR (after the shop page is stable) |
| **Day 3 morning** | F5 smart reply chips (once chat is working); F2 voice walkthrough for the 5 main screens |
| **Day 3 afternoon** | Polish only. Add P1 features (F6, F8, F9) only if the demo flow is stable. |

**Cut order if behind:** F2 → F5 → F4 → F3 → F1 (F1 stays longest because it protects the demo from AI delays).

---

## 10. Acceptance criteria (addendum)

1. Every AI-powered P0 flow uses `AIProgress`, with working retry and timeout states.
2. A first-time user can share their shop on WhatsApp (image + link) in ≤ 3 taps from shop creation.
3. Suggested replies appear in ≤ 3 s or hide gracefully; they never auto-send.
4. Walkthrough and celebrations can be turned off in Settings.
5. All new text renders correctly in the 4 demo languages, including inside exported images and PDFs.
6. No new P0/P1 feature breaks the 3-minute demo flow when its backend is unavailable (mock fallback works).

---

## 11. Risks

| Risk | Mitigation |
|---|---|
| Time: too many extras | Strict P0/P1/P2; cut order in Section 9 |
| Indic fonts missing in exported images/PDF | Preload and embed Noto fonts; test early on Day 2 |
| Backend endpoint not ready | `mockApi.js` with demo-data chip |
| Speech synthesis voices missing on some phones | Hide speaker button, never show an error |
| Web Share API not supported on desktop | Download and copy-link fallbacks |

---

## 12. Open questions

1. Should the share card show the seller's phone number, or only the QR/link (recommended: only the link)?
2. Which 4–5 languages need voice walkthrough audio for the demo?
3. Is the backend teammate able to provide `suggest-replies` by Day 3 morning, or should I mock it?
4. Do you want a custom domain or a short link (for example `sapnesach.app/s/lakshmi`) for the QR?
