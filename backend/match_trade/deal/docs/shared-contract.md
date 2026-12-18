# Shared-table contract

Shared tables are read-only and remain owned by Part 2 / Half A. They are never
created, migrated, or written by this service. The local shop/contact stubs
remain the default. Set `USE_SHARED_TABLES=true` to activate the Prisma
parameterized read adapters.

The adapter contract currently expects:

- `shops`: `id`, `user_id`, `verification_level`, and `contact_phone`.
- `find_needs`: `id` and `user_id`.
- `find_listings`: `id` and `user_id`.

Shop contact and verification reads, plus need-owner validation when opening a
need-based chat, use those tables. Listing lookup is exposed as a read-only port
for integration with the owning feature; there are no deal-service writes to
listings. Any schema mismatch fails explicitly rather than silently reverting
to the fake shop/contact data.

Contact phone lookup is only invoked by the existing accepted-deal flows, and
the phone remains subject to their participant checks and audit log. Keep
`USE_SHARED_TABLES` unset for unit tests and local demos.

## Agreed with Part 2 (integration decisions)

These decisions replace the earlier stub assumptions.

**`shop_stats` is owned by Part 3.** This service creates and writes it. Part 2
only reads it and must not create it. Columns:

| Column | Meaning |
| --- | --- |
| `shop_id` | The shop |
| `response_time_avg` | Average reply time, in **minutes** |
| `rating_avg` | Average rating, 0 to 5 |
| `review_count` | Number of reviews |
| `deals_done` | Deals finished by both sides |
| `offers_received` | Offers the shop has received |
| `last_active` | Last time the shop was active |

**`verification_level` is a number from 0 to 4** (0 = nothing verified,
4 = fully verified). The service also accepts the older words `UNVERIFIED`
(0) and `VERIFIED` (4) and reads numbers that come back as text. Anything else
fails loudly. Plain-language labels are in `src/services/verification.ts`
(0 not verified, 1 just started, 2 partly, 3 mostly, 4 fully verified). These
labels are placeholders: change them if Part 2 defines levels 1 to 3 differently.
B2B ranking uses `level / 4` as the verification score.

**Login.** Set `AUTH_MODE=jwt` with `JWT_SECRET` (and `JWT_ISSUER`) to use
Part 2's shared token. The claim names still have to be confirmed with Part 2
(see `docs/auth-contract.md`).

**Push.** Part 2 runs the app's one push system. This service still stores
subscriptions and writes `deal_notifications`, but its own web-push sending is
OFF unless `PUSH_ENABLED=true` (the default is `false`).

**Contact phone.** `contact_phone` is read only when the shop owner has opted in
to sharing it. If it is missing or empty, `getContactPhone` returns `null`. The
accept and contact routes then return `contactPhone: null` plus a plain
`contactNote`, share nothing, write no phone-share log, and never fail.

**Deleted or anonymised users.** A missing shop or user row is treated as
"unknown": verification is `null` ("Verification status is unavailable"), the
phone is `null`, and nothing crashes. Front ends should show a name such as
"Deleted user" when a profile can no longer be found.
