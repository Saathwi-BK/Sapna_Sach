---
applyTo: "backend/match_trade/deal/**"
---

# Deal and Trust Backend Rules

## Project

Sapna_Sach is a voice-first PWA that helps small and home businesses find buyers and suppliers directly, with no middleman and no payments.

## Scope and ownership

- Work only in `backend/match_trade/deal/` and `.github/instructions/deal.instructions.md`.
- Do not edit `frontend/`, `backend/match_trade/find/`, `backend/build_grow/`, or `backend/shared/`.
- Do not touch teammates' branches `part2-build-grow` or `feat/frontend-mvp`.
- Tables owned by this part start with `deal_`.
- This part owns `deal_deals` and `shop_stats`.
- Treat Part 2's `shops` table and Half A's `find_needs` and `find_listings` tables as read-only.
- API routes start with `/api/trade/deal`.

## Authentication and contact privacy

- Use a simple stub authentication middleware for now. The login token provides `userId` and `role`.
- Phone numbers belong to Part 2. Use one `getContactPhone(userId)` stub function, returning a fake number for now, so Part 2's implementation can replace it later.
- Never include a phone number in a response, notification, log, or message until an offer is accepted.
- Once accepted, only the two people in that deal may see the phone number; no third user may see it.
- Write an audit-log entry every time a phone number is shared.

## AI

- AI functions are pure: input in, output out, and no database access.
- Return `{ ok, data, confidence, error, language }` from AI functions.

## Technology

- Use Node.js, TypeScript, Express, PostgreSQL, and Prisma.
- Explain to the project owner before changing this technology choice.

## Feature order

1. Own-price offers, phone-sharing rule, and audit log.
2. Translated chat with consent.
3. Sales agent.
4. Supplier quotes and B2B requests with a shortlist.
5. Deal completion, reviews, ratings, response time, and trust check.
6. Reports, scam and risk detection, and disputes.
7. Weekly analytics and impact dashboard.

## Git and delivery

- Start by running `git status`, then `git fetch origin`, `git checkout main`, and `git pull origin main`.
- Create and switch to `part3-half-b-deal`; if it already exists, switch to it.
- After each numbered task step, run the tests, check `git status`, stage only files in this part's allowed folders, commit, and push this branch.
- Before each commit, check staged files for secrets. Never stage `.env`, keys, or tokens.
- Ensure `.gitignore` excludes `node_modules`, `.env`, and `dist`.
- Never push to `main`, force-push, merge, or change Git credentials or configuration.
- If a push or test fails, stop and report the exact error and what it likely means; do not work around it.
- After each step, summarize in three simple lines: what was built, how to run it, and the pushed commit message.
