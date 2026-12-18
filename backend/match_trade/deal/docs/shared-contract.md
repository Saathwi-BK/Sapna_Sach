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
