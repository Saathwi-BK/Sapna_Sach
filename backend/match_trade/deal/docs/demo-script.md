# Demo script: Trade and Trust

A 5-minute story for a live demo. It shows the two things this part promises:
buyers and sellers deal directly, and **a phone number is never shown until an
offer or quote is accepted**.

## Before you start (once)

1. In `backend/match_trade/deal`, copy `.env.example` to `.env`.
2. Put your database address in `DATABASE_URL` (never share it or commit `.env`).
3. Run `npm install`, then `npx prisma generate`, then `npm run db:migrate`.

## Run it

```
npm run demo
```

The demo starts the real service on a free port, plays the whole story below
over HTTP with stub login, checks the privacy rule at every step, and removes
its own rows when it finishes. It uses no outside services (translation, AI
and push are all off). If a privacy check ever fails, it stops and says so.

## What to say while it runs

| Step | What happens | What to point out |
| --- | --- | --- |
| 1 | Safety tips are fetched | Public, short, ready to translate |
| 2 | Asha (buyer) offers Rs 1200 to Ravi (seller) | The offer has no phone number |
| 3 | Asha tries to get Ravi's number early | Refused: the deal is not accepted yet |
| 4 | Asha types her number in the chat | It is hidden in the message and in the history |
| 5 | Ravi accepts the offer | Now, and only now, contact is shared, and the share is logged |
| 6 | Asha's notification | It never contains a number |
| 7 | Both sides mark the deal done | Needs both people |
| 8 | Asha reviews and rates Ravi | Only after a finished deal |
| 9 | Trust check for Ravi | A plain-language note from verification, rating and reply time |
| 10 | A supplier quotes a bulk order | A ranked shortlist explains why, with no phone |
| 11 | Asha accepts the quote | Contact is shared only at this point |
| 12 | Impact | Deals done and an estimate of commission saved (no middleman) |

## If something goes wrong

- "Set DATABASE_URL": `.env` is missing or `DATABASE_URL` is empty.
- A table does not exist: run `npm run db:migrate`.
- Slow or timing out: the database is far away. Try again, or use a nearer region.

## Notes for the Postman/Frontend team

The same calls are in `docs/postman_collection.json`. Contact numbers may be
`null` when the owner has not opted in to share one; the response then carries
a `contactNote` to show instead.
