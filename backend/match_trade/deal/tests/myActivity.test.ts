import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { MyActivity } from "../src/routes/myActivityRoutes";

describe("my offers, deals and disputes lists", () => {
  const seen: string[] = [];
  const fake: MyActivity = {
    async offers(userId) { seen.push(`offers:${userId}`); return [{ id: "o1" }]; },
    async deals(userId) { seen.push(`deals:${userId}`); return [{ id: "d1" }]; },
    async disputes(userId) { seen.push(`disputes:${userId}`); return []; },
    async chats(userId) { seen.push(`chats:${userId}`); return [{ id: "c1" }]; },
  };
  const app = createApp(undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, fake);

  it("returns only the signed-in user's items", async () => {
    const offers = await request(app).get("/api/trade/deal/me/offers").set("Authorization", "Bearer buyer-1:buyer");
    expect(offers.status).toBe(200);
    expect(offers.body).toEqual({ offers: [{ id: "o1" }] });
    expect((await request(app).get("/api/trade/deal/me/deals").set("Authorization", "Bearer seller-1:seller")).body).toEqual({ deals: [{ id: "d1" }] });
    expect((await request(app).get("/api/trade/deal/me/disputes").set("Authorization", "Bearer buyer-1:buyer")).body).toEqual({ disputes: [] });
    expect((await request(app).get("/api/trade/deal/me/chats").set("Authorization", "Bearer buyer-1:buyer")).body).toEqual({ chats: [{ id: "c1" }] });
    expect(seen).toEqual(["offers:buyer-1", "deals:seller-1", "disputes:buyer-1", "chats:buyer-1"]);
  });

  it("needs sign-in", async () => {
    expect((await request(app).get("/api/trade/deal/me/deals")).status).toBe(401);
  });
});
