import { Router, type Request, type RequestHandler, type Response } from "express";
import { authenticate } from "../middleware/auth";
import { DealServiceError } from "../services/dealService";
import { prismaClient } from "../repositories/prismaClient";

/**
 * Lists for the app's Orders, Offers, Chats and Disputes screens: everything the signed-in user
 * is part of, newest first (at most 50). Read only.
 */
export interface MyActivity {
  offers(userId: string): Promise<unknown[]>;
  deals(userId: string): Promise<unknown[]>;
  disputes(userId: string): Promise<unknown[]>;
  chats(userId: string): Promise<unknown[]>;
}

export function createPrismaMyActivity(prisma = prismaClient): MyActivity {
  return {
    async offers(userId) {
      const rows = await prisma.dealOffer.findMany({
        where: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { deal: { select: { id: true } } },
      });
      return rows.map((o) => ({
        id: o.id,
        buyerUserId: o.buyerUserId,
        sellerUserId: o.sellerUserId,
        productName: o.productName,
        price: o.price.toString(),
        currency: o.currency,
        needId: o.needId,
        status: o.status,
        dealId: o.deal?.id ?? null,
        createdAt: o.createdAt,
      }));
    },
    async deals(userId) {
      const rows = await prisma.deal.findMany({
        where: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { offer: { select: { productName: true, price: true, currency: true } } },
      });
      return rows.map((d) => ({
        id: d.id,
        offerId: d.offerId,
        buyerUserId: d.buyerUserId,
        sellerUserId: d.sellerUserId,
        productName: d.offer?.productName ?? null,
        price: d.offer?.price.toString() ?? null,
        currency: d.offer?.currency ?? "INR",
        acceptedAt: d.acceptedAt,
        buyerDoneAt: d.buyerDoneAt,
        sellerDoneAt: d.sellerDoneAt,
        doneAt: d.doneAt,
      }));
    },
    async chats(userId) {
      const rows = await prisma.dealChat.findMany({
        where: { OR: [{ participantOneUserId: userId }, { participantTwoUserId: userId }] },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { messages: { orderBy: { createdAt: "desc" }, take: 1, select: { text: true, senderUserId: true, createdAt: true } } },
      });
      return rows.map((c) => ({
        id: c.id,
        otherUserId: c.participantOneUserId === userId ? c.participantTwoUserId : c.participantOneUserId,
        offerId: c.offerId,
        needId: c.needId,
        lastMessage: c.messages[0] ?? null,
        createdAt: c.createdAt,
      }));
    },
    async disputes(userId) {
      const rows = await prisma.dealDispute.findMany({
        where: { deal: { OR: [{ buyerUserId: userId }, { sellerUserId: userId }] } },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      return rows.map((x) => ({
        id: x.id,
        dealId: x.dealId,
        openedByUserId: x.openedByUserId,
        reason: x.reason,
        status: x.status,
        createdAt: x.createdAt,
      }));
    },
  };
}

function asyncRoute(handler: (request: Request, response: Response) => Promise<void>): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

export function createMyActivityRouter(activity: MyActivity) {
  const router = Router();
  router.use(authenticate);
  for (const kind of ["offers", "deals", "disputes", "chats"] as const) {
    router.get(
      `/me/${kind}`,
      asyncRoute(async (request, response) => {
        if (!request.authUser) {
          throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
        }
        response.status(200).json({ [kind]: await activity[kind](request.authUser.userId) });
      }),
    );
  }
  return router;
}
