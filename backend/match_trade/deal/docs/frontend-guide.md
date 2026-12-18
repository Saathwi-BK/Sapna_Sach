# Deal API frontend guide

The API is mounted at `/api/trade/deal`. Set `baseUrl` to the service origin
plus that prefix, for example `http://localhost:3000/api/trade/deal`.
`docs/postman_collection.json` contains an importable request for every
documented operation. The TypeScript contract is generated from
[`openapi.yaml`](./openapi.yaml) at [`types/deal-api.d.ts`](./types/deal-api.d.ts).

## Authentication

Send `Authorization: Bearer <token>` on every route except `/health`,
`/ready`, and `/safety-tips`.

- Local stub mode (`AUTH_MODE=stub`, the default) accepts
  `<userId>:buyer`, `<userId>:seller`, `<userId>:both`, or `<userId>:admin`.
- JWT mode (`AUTH_MODE=jwt`) expects an HS256 token with `sub`, `role`, and a
  future `exp`. Roles are `buyer`, `seller`, `both`, and `admin`; `both` may
  perform buyer and seller actions but is not an administrator. The optional
  `JWT_ISSUER` must match the token's `iss`.

Use the role required by an operation: buyers create offers and B2B requests;
sellers accept offers and manage seller FAQs/quotes; either party can use
chat, translation, and sales-agent routes; administrative queues require
`admin`. Participant ownership is checked in addition to the role. Never
place a real JWT secret or bearer token in source control or client-side
bundles.

## Creating requests safely

All resource-creating `POST` requests require a unique `Idempotency-Key` header
(up to 128 characters). Reuse the same key only when retrying the same
operation after a network failure; use a new key for a new action.

```ts
const response = await fetch(`${baseUrl}/offers`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  },
  body: JSON.stringify({
    sellerUserId: "seller-id",
    productName: "Handmade basket",
    price: 250,
    currency: "INR",
  }),
});

if (!response.ok) {
  const error: { error: string; message: string } = await response.json();
  throw new Error(`${error.error}: ${error.message}`);
}
const offer = await response.json();
```

The API accepts JSON request bodies up to 32 KB. Validate inputs in the UI for
helpful feedback, but treat the API response as authoritative. Errors use
`{ "error": "<code>", "message": "<human-readable message>" }`.

## Contact privacy

Offer and quote creation, chat, notifications, and all pre-acceptance responses
must be treated as contact-private. Do not display or infer a phone number
before acceptance. Only accept an offer or quote from the intended seller or
buyer; after acceptance, contact details are returned only to an authorized
deal participant and the access is audited. Do not copy contact data to
analytics, logs, notifications, or chat messages.

## Lists, translation, and notifications

Paginated routes accept `limit` from 1 to 50 (default 20) and an optional UUID
`cursor`; continue using the returned `nextCursor` until it is absent. Chat
translation is opt-in: update `/chats/{id}/translation-consent` before
requesting translated chat output. Standalone translation requires `text` and
`toLang`; translation is masked before being sent to a provider and has a
rule-based fallback when no provider is configured.

Push subscription requests contain only the browser push `endpoint` and
`keys`. Notification push payloads intentionally contain only `title` and
`link`.

## Health and cross-origin requests

- `GET /health` is a liveness check and does not check the database.
- `GET /ready` returns 200 only when the database check succeeds; otherwise
  it returns 503.
- Set `CORS_ORIGINS` to a comma-separated allowlist of frontend origins. The
  preflight response allows `Authorization`, `Content-Type`, and
  `Idempotency-Key`.

The API does not process payments. Use [the OpenAPI contract](./openapi.yaml)
and the Postman collection as the endpoint reference.
