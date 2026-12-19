# Shared-table contract

Shared tables are read-only and remain owned by Part 2 / Half A. They are never
created, migrated, or written by this service. The local shop/contact stubs
remain the default. Set `USE_SHARED_TABLES=true` to activate the Prisma
parameterized read adapters.

The adapter contract currently expects:

- `shops`: `id`, `"ownerId"`, `"verificationLevel"` (int 0-4) and `status` (camelCase columns are quoted in SQL; rows with status `deleted` are hidden). The phone is never read from this table: it comes only from Part 2's `getContactPhone`.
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
(0 none, 1 phone verified, 2 live work shown, 3 business proof, 4 government ID), as defined by Part 2.
B2B ranking uses `level / 4` as the verification score.

**Login.** Real login is the default: Part 2's shared token, signed with
`AUTH_JWT_SECRET`, claims `sub`, `role` (`user` or `admin`), `iss` =
`sapna-sach`, `exp`. See `docs/auth-contract.md`.

**Push.** Part 2 runs the app's one push system. This service still stores
subscriptions and writes `deal_notifications`, but its own web-push sending is
OFF unless `PUSH_ENABLED=true` (the default is `false`).

**Contact phone.** The number comes only from Part 2's
`getContactPhone(db, userId)` (`backend/shared/src/contact.ts`). It returns
`null` if the owner has not turned on "show my phone", the phone is not
OTP-verified, the shop or account is deleted, or the id is not a uuid. It is
never cached. The one connection point is `src/repositories/part2Contact.ts`
(see the note inside it). Until that is connected, no phone is shared when
`USE_SHARED_TABLES=true`. If it is `null`, The
accept and contact routes then return `contactPhone: null` plus a plain
`contactNote`, share nothing, write no phone-share log, and never fail.

**Row level security.** Migration `20261219080000_enable_rls` turns it on for
every `deal_*` table and `shop_stats`, so Supabase public keys can read nothing.

**Deleted or anonymised users.** Shops with status `deleted` are hidden. A missing shop or user row is treated as
"unknown": verification is `null` ("Verification status is unavailable"), the
phone is `null`, and nothing crashes. Front ends should show a name such as
"Deleted user" when a profile can no longer be found.
