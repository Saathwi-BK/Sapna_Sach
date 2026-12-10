import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const originalCorsOrigins = process.env.CORS_ORIGINS;

afterEach(() => {
  if (originalCorsOrigins === undefined) {
    delete process.env.CORS_ORIGINS;
  } else {
    process.env.CORS_ORIGINS = originalCorsOrigins;
  }
});

describe("CORS allowlist", () => {
  it("allows configured origins and supports browser preflight", async () => {
    process.env.CORS_ORIGINS = "https://shop.example, https://admin.example";
    const app = createApp();

    const response = await request(app)
      .options("/api/trade/deal/chats")
      .set("Origin", "https://shop.example")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,idempotency-key");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "https://shop.example",
    );
    expect(response.headers["access-control-allow-headers"]).toContain(
      "Idempotency-Key",
    );
  });

  it("does not grant access to origins outside the configured list", async () => {
    process.env.CORS_ORIGINS = "https://shop.example";
    const app = createApp();

    const response = await request(app)
      .get("/api/trade/deal/health")
      .set("Origin", "https://unlisted.example");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
