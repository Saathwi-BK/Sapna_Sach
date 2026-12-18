# Authentication contract

All protected `/api/trade/deal` routes use the same `AuthenticatedUser`
interface. The public health and safety-tip endpoints do not require a token.
The service accepts either the local stub token or an HS256 JWT, selected with
`AUTH_MODE` (`stub` by default).

## Local stub

Use `Authorization: Bearer <userId>:<role>`, where role is `buyer`, `seller`,
`both`, or `admin`. Stub auth is for local development and tests only.

## JWT mode

Set `AUTH_MODE=jwt` and `JWT_SECRET` to a random secret of at least 32
characters. Optionally set `JWT_ISSUER` to require an exact `iss` claim.
Tokens must be signed with HS256 and contain:

```json
{
  "sub": "user-id",
  "role": "buyer",
  "exp": 1893456000,
  "iss": "trusted-issuer"
}
```

`sub` must be a non-empty user ID, `role` must be `buyer`, `seller`, `both`, or
`admin`, and `exp` is required and must be in the future. If `JWT_ISSUER` is
configured, `iss` must match it. The deal service verifies tokens but does not
issue them.

## Role and ownership rules

`both` can perform buyer and seller actions. It does not grant administrator
access. Admin report, flag, and dispute-resolution routes require `admin`.
Other protected routes still enforce resource ownership: only offer parties,
chat participants, deal participants, dispute participants (or admins for
dispute reads/messages), and authorized request parties can read their
resources. A valid role never replaces an ownership check.

Missing, invalid, expired, wrong-issuer, or unsupported-algorithm tokens return
the standard `UNAUTHORIZED` error. A valid token with an insufficient role
returns `FORBIDDEN`.
