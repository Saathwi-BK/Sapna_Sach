import { createHmac } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();
const secret = "local-test-secret-that-is-long-enough-123";
const envKeys = ["AUTH_MODE", "AUTH_JWT_SECRET", "JWT_SECRET", "JWT_ISSUER", "NODE_ENV"] as const;
const originalEnv = new Map<string, string | undefined>();

function signJwt(
  claims: Record<string, unknown>,
  signingSecret = secret,
): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const content = `${header}.${payload}`;
  const signature = createHmac("sha256", signingSecret)
    .update(content)
    .digest("base64url");
  return `${content}.${signature}`;
}

function validClaims(role = "user", overrides: Record<string, unknown> = {}) {
  return {
    sub: "buyer-1",
    role,
    iss: "sapna-sach",
    exp: Math.floor(Date.now() / 1000) + 60,
    ...overrides,
  };
}

describe("authentication modes", () => {
  beforeEach(() => {
    for (const key of envKeys) originalEnv.set(key, process.env[key]);
    process.env.AUTH_MODE = "jwt";
    process.env.AUTH_JWT_SECRET = secret;
    delete process.env.JWT_SECRET;
    delete process.env.JWT_ISSUER;
  });

  afterEach(() => {
    for (const key of envKeys) {
      const value = originalEnv.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    originalEnv.clear();
  });

  it("rejects missing and malformed bearer tokens", async () => {
    const missing = await request(app).get("/api/trade/deal/offers/not-a-uuid");
    const malformed = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", "Bearer not.a.jwt");

    expect(missing.status).toBe(401);
    expect(malformed.status).toBe(401);
    expect(malformed.body.error).toBe("UNAUTHORIZED");
  });

  it("rejects invalid signatures, expired tokens, and wrong issuers", async () => {
    const invalidSignature = signJwt(validClaims(), `${secret}-wrong`);
    const expired = signJwt(validClaims("user", {
      exp: Math.floor(Date.now() / 1000) - 1,
    }));
    process.env.JWT_ISSUER = "trusted-issuer";
    const wrongIssuer = signJwt(validClaims("user", { iss: "untrusted" }));

    delete process.env.JWT_ISSUER;
    const missingIssuer = signJwt({
      sub: "buyer-1",
      role: "user",
      exp: Math.floor(Date.now() / 1000) + 60,
    });
    const oldRole = signJwt(validClaims("buyer"));

    for (const token of [invalidSignature, expired, wrongIssuer, missingIssuer, oldRole]) {
      const response = await request(app)
        .get("/api/trade/deal/offers/not-a-uuid")
        .set("Authorization", `Bearer ${token}`);
      expect(response.status).toBe(401);
      expect(response.body.error).toBe("UNAUTHORIZED");
    }
  });

  it("accepts Part 2 user and admin tokens and rejects other roles", async () => {
    for (const role of ["user", "admin"]) {
      const valid = await request(app)
        .get("/api/trade/deal/offers/not-a-uuid")
        .set("Authorization", `Bearer ${signJwt(validClaims(role))}`);
      expect(valid.status).toBe(400);
      expect(valid.body.error).toBe("INVALID_OFFER_ID");
    }
    const sellerRole = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", `Bearer ${signJwt(validClaims("seller"))}`);
    expect(sellerRole.status).toBe(401);
  });

  it("lets a normal user act as buyer, and only admins reach admin routes", async () => {
    const user = signJwt(validClaims("user"));
    const created = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", `Bearer ${user}`)
      .set("Idempotency-Key", "role-check")
      .send({ productName: "Basket", price: 250 });
    expect(created.status).not.toBe(403);
    const adminRoute = await request(app)
      .get("/api/trade/deal/admin/reports")
      .set("Authorization", `Bearer ${user}`);
    expect(adminRoute.status).toBe(403);
  });

  it("uses real tokens by default and refuses stub login in production", async () => {
    delete process.env.AUTH_MODE;
    const fake = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", "Bearer buyer-1:both");
    expect(fake.status).toBe(401);
    process.env.AUTH_MODE = "stub";
    process.env.NODE_ENV = "production";
    const prod = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", "Bearer buyer-1:both");
    expect(prod.status).toBe(500);
  });

  it("keeps the existing stub bearer format and accepts the both role", async () => {
    process.env.AUTH_MODE = "stub";
    const response = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", "Bearer buyer-1:both");
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("INVALID_OFFER_ID");
  });

  it("reports incomplete JWT configuration explicitly", async () => {
    process.env.AUTH_JWT_SECRET = "";
    const response = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", `Bearer ${signJwt(validClaims())}`);
    expect(response.status).toBe(500);
    expect(response.body.error).toBe("AUTH_CONFIGURATION_ERROR");
  });
});
