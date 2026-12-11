# Sapne Sach — Addendum v1.1 Backend Service

Implements the backend API contracts and schema extensions defined in **Sapne Sach Feature Addendum PRD v1.1 (Section 7)**:

- `POST /api/chat/suggest-replies` (F5): returns up to 3 seller-language reply chips (`<= 60` chars each) using listing context.
- `GET /api/today` (F12): returns up to 3 actionable daily seller tasks with route keys.
- `GET /api/orders`, `POST /api/orders`, `PATCH /api/orders/:id` (F11): order creation and status timeline (`Placed -> Accepted -> Preparing -> Ready -> Delivered | Cancelled`).
- `GET /api/saved`, `POST /api/saved/:sellerId`, `DELETE /api/saved/:sellerId` (F10): buyer saved sellers list.
- `POST /api/reviews` (F13): star + optional voice transcript review linked to an `orderId`.

## Run & Test

```bash
cd backend/addendum
npm test
npm start
```
