import webpush from "web-push";
import type {
  PushPayload,
  PushSender,
  PushSubscriptionRecord,
} from "./notificationService";

type WebPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

type SendNotification = (
  subscription: WebPushSubscription,
  payload: string,
) => Promise<unknown>;

export class WebPushSender implements PushSender {
  constructor(
    private readonly sendNotification: SendNotification = (subscription, payload) =>
      webpush.sendNotification(subscription, payload),
  ) {}

  async send(
    subscription: PushSubscriptionRecord,
    payload: PushPayload,
  ): Promise<"sent" | "expired"> {
    try {
      await this.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh,
            auth: subscription.auth,
          },
        },
        JSON.stringify({ title: payload.title, link: payload.link }),
      );
      return "sent";
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        (error.statusCode === 404 || error.statusCode === 410)
      ) {
        return "expired";
      }
      throw error;
    }
  }
}

// Sending is OFF unless PUSH_ENABLED=true. Part 2 owns the app's push system,
// so by default this service only stores subscriptions and creates
// deal_notifications.
export function createWebPushSenderFromEnv(): WebPushSender | undefined {
  if (process.env.PUSH_ENABLED?.trim().toLowerCase() !== "true") return undefined;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey && !privateKey && !subject) return undefined;
  if (!publicKey || !privateKey || !subject) {
    throw new Error(
      "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT must be set together",
    );
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return new WebPushSender();
}
