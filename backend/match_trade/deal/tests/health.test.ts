import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { app, createApp } from "../src/app";

describe("GET /api/trade/deal/health", () => {
  it("returns a healthy response", async () => {
    const response = await request(app).get("/api/trade/deal/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it("reports readiness only when the database check succeeds", async () => {
    const healthy = createApp(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      async () => {},
    );
    const unavailable = createApp(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      async () => {
        throw new Error("database unavailable");
      },
    );
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const ready = await request(healthy).get("/api/trade/deal/ready");
    const notReady = await request(unavailable).get("/api/trade/deal/ready");

    expect(ready.status).toBe(200);
    expect(ready.body).toEqual({ ok: true });
    expect(notReady.status).toBe(503);
    expect(notReady.body).toEqual({
      error: "NOT_READY",
      message: "The database is unavailable",
    });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
