import { describe, expect, it } from "vitest";
import {
  WebPushSender,
} from "../src/services/webPushSender";

describe("WebPushSender", () => {
  const subscription = {
    id: "subscription-1",
    userId: "buyer-1",
    endpoint: "https://push.example.test/subscription",
    p256dh: "public-key",
    auth: "auth-secret",
    idempotencyKey: "subscription-key",
    createdAt: new Date(),
  };

  it("serializes exactly a generic title and link for the web-push transport", async () => {
    let payload = "";
    const sender = new WebPushSender(async (_subscription, value) => {
      payload = value;
    });

    await expect(
      sender.send(subscription, {
        title: "Sapna Sach update",
        link: "/notifications",
      }),
    ).resolves.toBe("sent");
    expect(JSON.parse(payload)).toEqual({
      title: "Sapna Sach update",
      link: "/notifications",
    });
  });

  it("marks 404 and 410 endpoints expired and rethrows other delivery errors", async () => {
    for (const statusCode of [404, 410]) {
      const expiredSender = new WebPushSender(async () => {
        throw { statusCode };
      });
      await expect(
        expiredSender.send(subscription, {
          title: "Sapna Sach update",
          link: "/notifications",
        }),
      ).resolves.toBe("expired");
    }

    const failedSender = new WebPushSender(async () => {
      throw new Error("temporary delivery failure");
    });
    await expect(
      failedSender.send(subscription, {
        title: "Sapna Sach update",
        link: "/notifications",
      }),
    ).rejects.toThrow("temporary delivery failure");
  });
});
