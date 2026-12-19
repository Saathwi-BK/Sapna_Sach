# Authentication contract

All protected `/api/trade/deal` routes use the same `AuthenticatedUser`
interface. The public health and safety-tip endpoints do not require a token.
The service verifies the shared Part 2 token (HS256). Real tokens are the
default (`AUTH_MODE=jwt`). The fake stub login only works when `AUTH_MODE=stub`
is set on purpose, and never when `NODE_ENV=production`.

## Shared token (from Part 2)

Signed with the shared `AUTH_JWT_SECRET` (32+ characters; the same value as
Part 2, shared privately and never put in GitHub). Claims:

| Claim | Value |
| --- | --- |
| `sub` | User id (a uuid string) |
| `role` | `"user"` or `"admin"` only. There is no buyer or seller role |
| `iss` | Must be `"sapna-sach"` (override with `JWT_ISSUER` if ever needed) |
| `exp` | Required, must be in the future (1 hour after `iat`) |
| `iat` | Issued at |

A token with any other role, a wrong or missing `iss`, or a bad signature gets
401. The deal service verifies tokens but does not issue them.

`user` can do both buyer and seller actions; `admin` is for admin routes only.
Whether someone is the seller of a shop comes from the data (the shop's
`"ownerId"` equals `sub`), and offers, chats, deals and quotes are always
checked against the user ids of the people involved.

## Local stub (development and tests only)

With `AUTH_MODE=stub`, use `Authorization: Bearer <userId>:<role>`, where role
is `buyer`, `seller`, `both`, or `admin`. The test suite sets this itself.

## Role and ownership rules

A `user` token can perform buyer and seller actions. It does not grant administrator
access. Admin report, flag, and dispute-resolution routes require `admin`.
Other protected routes still enforce resource ownership: only offer parties,
chat participants, deal participants, dispute participants (or admins for
dispute reads/messages), and authorized request parties can read their
resources. A valid role never replaces an ownership check.

Missing, invalid, expired, wrong-issuer, or unsupported-algorithm tokens return
the standard `UNAUTHORIZED` error. A valid token with an insufficient role
returns `FORBIDDEN`.
