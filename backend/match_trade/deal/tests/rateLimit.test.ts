import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createRateLimiter } from "../src/middleware/rateLimit";

describe("createRateLimiter", () => {
  it("returns a consistent 429 response after the configured request limit", async () => {
    const app = express();
    app.use(createRateLimiter(2, 60_000));
    app.get("/", (_request, response) => response.json({ ok: true }));

    expect((await request(app).get("/")).status).toBe(200);
    expect((await request(app).get("/")).status).toBe(200);
    const limited = await request(app).get("/");
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      error: "RATE_LIMITED",
      message: "Too many requests. Try again shortly.",
    });
    expect(limited.headers["retry-after"]).toBeTruthy();
  });
});
