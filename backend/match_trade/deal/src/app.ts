import "./config";
import express from "express";
import { createPrismaChatService } from "./repositories/prismaChatRepository";
import { createPrismaDealService } from "./repositories/prismaDealRepository";
import { createPrismaTrustService } from "./repositories/prismaTrustRepository";
import { createPrismaNotificationService } from "./repositories/prismaNotificationRepository";
import { createChatRouter } from "./routes/chatRoutes";
import { createDealRouter } from "./routes/dealRoutes";
import { createNotificationRouter } from "./routes/notificationRoutes";
import { createTrustRouter } from "./routes/trustRoutes";
import type { ChatService } from "./services/chatService";
import { DealServiceError, type DealService } from "./services/dealService";
import type { TrustService } from "./services/trustService";
import type { NotificationService } from "./services/notificationService";

export function createApp(
  dealService: DealService = createPrismaDealService(),
  chatService: ChatService = createPrismaChatService(),
  trustService: TrustService = createPrismaTrustService(),
  notificationService: NotificationService = createPrismaNotificationService(),
) {
  const app = express();

  app.use(express.json({ limit: "32kb" }));

  app.get("/api/trade/deal/health", (_request, response) => {
    response.status(200).json({ ok: true });
  });

  app.use("/api/trade/deal", createDealRouter(dealService));
  app.use("/api/trade/deal", createChatRouter(chatService));
  app.use("/api/trade/deal", createTrustRouter(trustService));
  app.use("/api/trade/deal", createNotificationRouter(notificationService));

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      next: express.NextFunction,
    ) => {
      if (response.headersSent) {
        next(error);
        return;
      }

      if (error instanceof DealServiceError) {
        response.status(error.status).json({
          error: error.code,
          message: error.message,
        });
        return;
      }

      if (error instanceof SyntaxError && "status" in error && error.status === 400) {
        response.status(400).json({
          error: "INVALID_JSON",
          message: "Request body must be valid JSON",
        });
        return;
      }

      if (process.env.NODE_ENV === "test" && error instanceof Error) {
        console.error(
          "Deal API request failed (test stack)",
          error.stack?.split("\n").slice(1).join("\n") ?? "No stack frames available",
        );
      } else {
        console.error(
          "Deal API request failed",
          error instanceof Error ? error.name : "UnknownError",
        );
      }
      response.status(500).json({
        error: "INTERNAL_SERVER_ERROR",
        message: "The request could not be completed",
      });
    },
  );

  return app;
}

export const app = createApp();
