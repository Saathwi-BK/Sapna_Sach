import { createHmac } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();
const secret = "local-test-secret-that-is-long-enough-123";
const envKeys = ["AUTH_MODE", "JWT_SECRET", "JWT_ISSUER"] as const;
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

function validClaims(role = "buyer", overrides: Record<string, unknown> = {}) {
  return {
    sub: "buyer-1",
    role,
    exp: Math.floor(Date.now() / 1000) + 60,
    ...overrides,
  };
}

describe("authentication modes", () => {
  beforeEach(() => {
    for (const key of envKeys) originalEnv.set(key, process.env[key]);
    process.env.AUTH_MODE = "jwt";
    process.env.JWT_SECRET = secret;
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
    const expired = signJwt(validClaims("buyer", {
      exp: Math.floor(Date.now() / 1000) - 1,
    }));
    process.env.JWT_ISSUER = "trusted-issuer";
    const wrongIssuer = signJwt(validClaims("buyer", { iss: "untrusted" }));

    for (const token of [invalidSignature, expired, wrongIssuer]) {
      const response = await request(app)
        .get("/api/trade/deal/offers/not-a-uuid")
        .set("Authorization", `Bearer ${token}`);
      expect(response.status).toBe(401);
      expect(response.body.error).toBe("UNAUTHORIZED");
    }
  });

  it("accepts supported roles and rejects actions assigned to another role", async () => {
    const both = signJwt(validClaims("both"));
    const valid = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", `Bearer ${both}`);
    expect(valid.status).toBe(400);
    expect(valid.body.error).toBe("INVALID_OFFER_ID");

    const seller = signJwt(validClaims("seller"));
    const denied = await request(app)
      .post("/api/trade/deal/offers")
      .set("Authorization", `Bearer ${seller}`)
      .set("Idempotency-Key", "wrong-role")
      .send({
        sellerUserId: "seller-2",
        productName: "Basket",
        price: 250,
      });
    expect(denied.status).toBe(403);
    expect(denied.body.error).toBe("FORBIDDEN");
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
    process.env.JWT_SECRET = "";
    const response = await request(app)
      .get("/api/trade/deal/offers/not-a-uuid")
      .set("Authorization", `Bearer ${signJwt(validClaims())}`);
    expect(response.status).toBe(500);
    expect(response.body.error).toBe("AUTH_CONFIGURATION_ERROR");
  });
});
