/**
 * Demo story for Part 3 Half B: "Trade and Trust".
 *
 * Run with:  npm run demo
 * Needs DATABASE_URL (migrations applied). It starts the real app on a free
 * port, walks one buyer and one seller through a whole deal over HTTP, and
 * checks the privacy rule as it goes. Its own rows are removed at the end.
 * Everything runs with stub login and no outside services.
 */
import "dotenv/config";
import type { AddressInfo } from "node:net";

process.env.AUTH_MODE = "stub";
process.env.TRANSLATION_PROVIDER = "disabled";
process.env.PUSH_ENABLED = "false";

const runId = `demo-${Date.now().toString(36)}`;
const buyer = `${runId}-asha`;
const seller = `${runId}-ravi`;
const supplier = `${runId}-supplier`;
const phone = "9876543210";
let base = "";
let step = 0;
let key = 0;

type Json = Record<string, any>;

async function call(
  method: string,
  path: string,
  user: string | null,
  body?: unknown,
  idempotent = false,
): Promise<{ status: number; body: Json }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (user) headers.Authorization = `Bearer ${user}`;
  if (idempotent) headers["Idempotency-Key"] = `${runId}-${++key}`;
  const response = await fetch(`${base}/api/trade/deal${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : {} };
}

function say(title: string, detail?: string) {
  console.log(`\n${++step}. ${title}`);
  if (detail) console.log(`   ${detail}`);
}

function expectStatus(result: { status: number; body: Json }, ...ok: number[]) {
  if (!ok.includes(result.status)) {
    throw new Error(
      `Unexpected status ${result.status}: ${JSON.stringify(result.body)}`,
    );
  }
}

function expectNoPhone(label: string, value: unknown) {
  if (JSON.stringify(value).includes(phone)) {
    throw new Error(`PRIVACY BREAK: phone number visible in ${label}`);
  }
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL in .env first (see docs/demo-script.md).");
  }
  const { createApp } = await import("../src/app");
  const server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const { prismaClient } = await import("../src/repositories/prismaClient");

  try {
    console.log("Sapna Sach - Trade and Trust demo");
    console.log(`Buyer: Asha (${buyer})   Seller: Ravi (${seller})`);

    const tips = await call("GET", "/safety-tips", null);
    expectStatus(tips, 200);
    say("Safety tips are public", `${tips.body.tips.length} short tips, ready for translation.`);

    const offer = await call("POST", "/offers", `${buyer}:buyer`, {
      sellerUserId: seller,
      productName: "Handmade bamboo baskets (10)",
      price: 1200,
    }, true);
    expectStatus(offer, 201);
    expectNoPhone("the new offer", offer.body);
    say("Asha offers Rs 1200 for 10 baskets", "No phone number is shown to anyone yet.");

    const early = await call("GET", `/offers/${offer.body.id}/contact`, `${buyer}:buyer`);
    if (early.status !== 409) throw new Error("Contact must be blocked before acceptance");
    say("Asha tries to get Ravi's number early", `Blocked (${early.body.error}). Good.`);

    const chat = await call("POST", "/chats", `${buyer}:buyer`, {
      participantUserId: seller,
      offerId: offer.body.id,
    }, true);
    expectStatus(chat, 201, 200);
    const sent = await call("POST", `/chats/${chat.body.id}/messages`, `${buyer}:buyer`, {
      text: `Can you do it by Friday? Call me on ${phone}`,
    }, true);
    expectStatus(sent, 201, 200);
    expectNoPhone("the chat message", sent.body);
    const history = await call("GET", `/chats/${chat.body.id}`, `${seller}:seller`);
    expectStatus(history, 200);
    expectNoPhone("the chat history", history.body);
    say("Asha types her number in the chat", "The number is hidden before the deal is accepted.");

    const accepted = await call("POST", `/offers/${offer.body.id}/accept`, `${seller}:seller`, undefined, true);
    expectStatus(accepted, 200);
    say(
      "Ravi accepts the offer",
      accepted.body.contactPhone
        ? "The contact is now shared with the buyer, and the share is logged."
        : `No phone shared: ${accepted.body.contactNote}`,
    );

    const alerts = await call("GET", "/notifications", `${buyer}:buyer`);
    expectStatus(alerts, 200);
    expectNoPhone("notifications", alerts.body);
    say("Asha gets an in-app notification", "It never contains a phone number.");

    const done1 = await call("POST", `/deals/${accepted.body.dealId}/done`, `${seller}:seller`);
    expectStatus(done1, 200);
    const done2 = await call("POST", `/deals/${accepted.body.dealId}/done`, `${buyer}:buyer`);
    expectStatus(done2, 200);
    say("Both sides confirm the deal is done");

    const review = await call("POST", "/reviews", `${buyer}:buyer`, {
      dealId: accepted.body.dealId,
      shopId: seller,
      text: "Lovely baskets and delivered on time.",
    }, true);
    expectStatus(review, 201, 200);
    const rating = await call("POST", "/ratings", `${buyer}:buyer`, {
      dealId: accepted.body.dealId,
      score: 5,
    }, true);
    expectStatus(rating, 201, 200);
    say("Asha leaves a review and 5 stars");

    const trust = await call("GET", `/trust/${seller}`, `${buyer}:buyer`);
    expectStatus(trust, 200);
    say("Anyone can read Ravi's trust check", `"${trust.body.trustNote}"`);

    const request = await call("POST", "/b2b/requests", `${buyer}:buyer`, {
      category: "packaging",
      item: "Cotton bags",
      quantity: "500",
      neededBy: "next month",
      area: "Jaipur",
      budget: 15000,
    }, true);
    expectStatus(request, 201);
    const quote = await call("POST", `/b2b/requests/${request.body.id}/quotes`, `${supplier}:seller`, {
      supplierShopId: supplier,
      price: 14000,
      deliveryDate: "in 3 weeks",
    }, true);
    expectStatus(quote, 201);
    const shortlist = await call("GET", `/b2b/requests/${request.body.id}/shortlist`, `${buyer}:buyer`);
    expectStatus(shortlist, 200);
    expectNoPhone("the B2B shortlist", shortlist.body);
    say("A supplier quotes for a bulk order", "The ranked shortlist explains why, and shows no phone.");
    const b2bAccepted = await call("POST", `/b2b/quotes/${quote.body.id}/accept`, `${buyer}:buyer`, undefined, true);
    expectStatus(b2bAccepted, 200);
    say("Asha accepts the supplier's quote", "Only now can contact be shared.");

    const impact = await call("GET", "/impact", `${buyer}:buyer`);
    expectStatus(impact, 200);
    say("Impact: money saved by trading with no middleman", JSON.stringify(impact.body));

    console.log("\nDemo finished. Every privacy check passed.");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    const prisma = prismaClient;
    {
      const starts = { startsWith: runId };
      try {
        await prisma.dealChat.deleteMany({ where: { OR: [{ participantOneUserId: starts }, { participantTwoUserId: starts }] } });
        await prisma.deal.deleteMany({ where: { OR: [{ buyerUserId: starts }, { sellerUserId: starts }] } });
        await prisma.dealOffer.deleteMany({ where: { buyerUserId: starts } });
        await prisma.shopStats.deleteMany({ where: { shopId: starts } });
        await prisma.$disconnect();
      } catch {
        console.log("(Some demo rows could not be cleaned up; they are tagged with " + runId + ")");
      }
    }
  }
}

main().catch((error) => {
  console.error("\nDemo stopped:", error instanceof Error ? error.message : error);
  process.exit(1);
});
