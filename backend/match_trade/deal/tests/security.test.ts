import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const app = createApp();
const prefix = "/api/trade/deal";
const id = "00000000-0000-4000-8000-000000000001";
const protectedRoutes: Array<[string, string]> = [
  ["POST", "/offers"],
  ["GET", `/offers/${id}`],
  ["POST", `/offers/${id}/accept`],
  ["POST", `/offers/${id}/reject`],
  ["GET", `/offers/${id}/contact`],
  ["POST", "/chats"],
  ["POST", `/chats/${id}/messages`],
  ["GET", `/chats/${id}`],
  ["PUT", `/chats/${id}/translation-consent`],
  ["POST", "/translate"],
  ["POST", `/deals/${id}/done`],
  ["POST", "/reviews"],
  ["GET", `/reviews/${id}`],
  ["POST", "/ratings"],
  ["GET", `/trust/${id}`],
  ["GET", "/notifications"],
  ["POST", "/notifications/subscribe"],
  ["POST", "/reports"],
  ["GET", "/admin/reports"],
  ["PATCH", `/admin/reports/${id}`],
  ["GET", "/admin/flags"],
  ["POST", "/disputes"],
  ["GET", `/disputes/${id}`],
  ["POST", `/disputes/${id}/messages`],
  ["PATCH", `/admin/disputes/${id}`],
  ["GET", "/seller-faq"],
  ["POST", "/seller-faq"],
  ["PATCH", `/seller-faq/${id}`],
  ["DELETE", `/seller-faq/${id}`],
  ["POST", `/sales-agent/${id}`],
  ["POST", "/b2b/requests"],
  ["GET", "/b2b/requests"],
  ["POST", `/b2b/requests/${id}/quotes`],
  ["GET", `/b2b/requests/${id}/quotes`],
  ["GET", `/b2b/requests/${id}/shortlist`],
  ["POST", `/b2b/quotes/${id}/accept`],
  ["GET", "/analytics/weekly"],
  ["GET", "/impact"],
];

function callRoute(method: string, path: string) {
  const url = `${prefix}${path}`;
  switch (method) {
    case "GET":
      return request(app).get(url);
    case "POST":
      return request(app).post(url);
    case "PUT":
      return request(app).put(url);
    case "PATCH":
      return request(app).patch(url);
    case "DELETE":
      return request(app).delete(url);
    default:
      throw new Error(`Unsupported test method ${method}`);
  }
}

describe("route security boundaries", () => {
  it.each(protectedRoutes)("%s %s requires authentication", async (method, path) => {
    const response = await callRoute(method, path);
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      error: "UNAUTHORIZED",
      message: expect.any(String),
    });
  });

  it("keeps health and safety tips public", async () => {
    const [health, tips] = await Promise.all([
      request(app).get(`${prefix}/health`),
      request(app).get(`${prefix}/safety-tips`),
    ]);
    expect(health.status).toBe(200);
    expect(tips.status).toBe(200);
  });

  it("returns consistent errors for invalid JSON and oversized bodies", async () => {
    const invalidJson = await request(app)
      .post(`${prefix}/offers`)
      .set("content-type", "application/json")
      .send('{"productName":');
    expect(invalidJson.status).toBe(400);
    expect(invalidJson.body).toMatchObject({
      error: "INVALID_JSON",
      message: expect.any(String),
    });

    const oversized = await request(app)
      .post(`${prefix}/translate`)
      .set("content-type", "application/json")
      .send(`{"text":"${"x".repeat(33 * 1024)}"}`);
    expect(oversized.status).toBe(413);
    expect(oversized.body).toMatchObject({
      error: "PAYLOAD_TOO_LARGE",
      message: expect.any(String),
    });
  });
});
