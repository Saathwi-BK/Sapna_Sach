import express from "express";

export const app = express();

app.use(express.json());

app.get("/api/trade/deal/health", (_request, response) => {
  response.status(200).json({ ok: true });
});
