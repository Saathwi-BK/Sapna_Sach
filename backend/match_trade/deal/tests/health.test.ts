import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app";

describe("GET /api/trade/deal/health", () => {
  it("returns a healthy response", async () => {
    const response = await request(app).get("/api/trade/deal/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });
});
