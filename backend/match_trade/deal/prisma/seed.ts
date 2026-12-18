import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const demoUsers = {
  buyer: "demo-buyer",
  sellerOne: "demo-seller-one",
  sellerTwo: "demo-seller-two",
};
const demoShops = [
  { id: "demo-shop-one", ownerUserId: demoUsers.sellerOne },
  { id: "demo-shop-two", ownerUserId: demoUsers.sellerTwo },
];

async function seed() {
  const acceptedOffer = await prisma.dealOffer.upsert({
    where: {
      buyerUserId_idempotencyKey: {
        buyerUserId: demoUsers.buyer,
        idempotencyKey: "seed-accepted-offer",
      },
    },
    update: {},
    create: {
      buyerUserId: demoUsers.buyer,
      sellerUserId: demoUsers.sellerOne,
      productName: "Handmade gift baskets",
      price: 850,
      currency: "INR",
      idempotencyKey: "seed-accepted-offer",
      status: "ACCEPTED",
    },
  });
  await prisma.dealOffer.upsert({
    where: {
      buyerUserId_idempotencyKey: {
        buyerUserId: demoUsers.buyer,
        idempotencyKey: "seed-pending-offer",
      },
    },
    update: {},
    create: {
      buyerUserId: demoUsers.buyer,
      sellerUserId: demoUsers.sellerTwo,
      productName: "Cotton table runners",
      price: 500,
      currency: "INR",
      idempotencyKey: "seed-pending-offer",
    },
  });
  const deal = await prisma.deal.upsert({
    where: { offerId: acceptedOffer.id },
    update: {},
    create: {
      offerId: acceptedOffer.id,
      buyerUserId: demoUsers.buyer,
      sellerUserId: demoUsers.sellerOne,
      acceptanceIdempotencyKey: "seed-acceptance",
      buyerDoneAt: new Date(),
      sellerDoneAt: new Date(),
      doneAt: new Date(),
    },
  });
  const chat = await prisma.dealChat.upsert({
    where: {
      participantOneUserId_idempotencyKey: {
        participantOneUserId: demoUsers.buyer,
        idempotencyKey: "seed-chat",
      },
    },
    update: {},
    create: {
      participantOneUserId: demoUsers.buyer,
      participantTwoUserId: demoUsers.sellerOne,
      offerId: acceptedOffer.id,
      idempotencyKey: "seed-chat",
    },
  });
  await prisma.dealMessage.upsert({
    where: {
      chatId_senderUserId_idempotencyKey: {
        chatId: chat.id,
        senderUserId: demoUsers.buyer,
        idempotencyKey: "seed-message",
      },
    },
    update: {},
    create: {
      chatId: chat.id,
      senderUserId: demoUsers.buyer,
      idempotencyKey: "seed-message",
      text: "Thanks, the baskets arrived in good condition.",
    },
  });
  await prisma.dealReview.upsert({
    where: {
      dealId_reviewerUserId: {
        dealId: deal.id,
        reviewerUserId: demoUsers.buyer,
      },
    },
    update: {},
    create: {
      dealId: deal.id,
      reviewerUserId: demoUsers.buyer,
      idempotencyKey: "seed-review",
      shopId: demoShops[0].id,
      text: "Friendly communication and good quality.",
    },
  });
  for (const shop of demoShops) {
    await prisma.shopStats.upsert({
      where: { shopId: shop.id },
      update: {},
      create: {
        shopId: shop.id,
        responseTimeAvg: shop.id === demoShops[0].id ? 45 : 90,
        ratingAvg: shop.id === demoShops[0].id ? 4.8 : 4.4,
        reviewCount: shop.id === demoShops[0].id ? 1 : 0,
        offersReceived: 1,
        dealsDone: shop.id === demoShops[0].id ? 1 : 0,
      },
    });
  }
  console.log("Seeded demo shops, three user IDs, offers, chat, deal, and review.");
}

seed()
  .catch((error: unknown) => {
    console.error(
      "Deal demo seed failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
