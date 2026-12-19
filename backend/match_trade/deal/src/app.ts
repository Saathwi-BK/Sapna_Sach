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
import { createModerationRouter } from "./routes/moderationRoutes";
import { createPrismaModerationService } from "./repositories/prismaModerationRepository";
import { createPrismaDisputeService } from "./repositories/prismaDisputeRepository";
import { createDisputeRouter } from "./routes/disputeRoutes";
import { createSalesRouter } from "./routes/salesRoutes";
import { createPrismaSalesService } from "./repositories/prismaSalesRepository";
import { createB2BRouter } from "./routes/b2bRoutes";
import { createPrismaB2BService } from "./repositories/prismaB2BRepository";
import { createAnalyticsRouter } from "./routes/analyticsRoutes";
import { createPrismaAnalyticsService } from "./repositories/prismaAnalyticsRepository";
import type { ChatService } from "./services/chatService";
import { DealServiceError, type DealService } from "./services/dealService";
import type { TrustService } from "./services/trustService";
import type { NotificationService } from "./services/notificationService";
import type { ModerationService } from "./services/moderationService";
import type { DisputeService } from "./services/disputeService";
import type { SalesService } from "./services/salesService";
import type { B2BService } from "./services/b2bService";
import type { AnalyticsService } from "./services/analyticsService";
import { safetyTips } from "./services/safetyService";
import { createMyActivityRouter, createPrismaMyActivity, type MyActivity } from "./routes/myActivityRoutes";
import { createRateLimiter } from "./middleware/rateLimit";
import { checkDatabaseReady } from "./repositories/prismaClient";

export function createApp(
  dealService: DealService = createPrismaDealService(),
  chatService: ChatService = createPrismaChatService(),
  trustService: TrustService = createPrismaTrustService(),
  notificationService: NotificationService = createPrismaNotificationService(),
  moderationService: ModerationService = createPrismaModerationService(),
  disputeService: DisputeService = createPrismaDisputeService(),
  salesService: SalesService = createPrismaSalesService(),
  b2bService: B2BService = createPrismaB2BService(),
  analyticsService: AnalyticsService = createPrismaAnalyticsService(),
  readyCheck: () => Promise<void> = checkDatabaseReady,
  myActivity: MyActivity = createPrismaMyActivity(),
) {
  const app = express();

  const allowedOrigins = new Set(
    (process.env.CORS_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  app.use((request, response, next) => {
    const origin = request.header("Origin");
    if (origin && allowedOrigins.has(origin)) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.append("Vary", "Origin");
      response.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      );
      response.setHeader(
        "Access-Control-Allow-Headers",
        "Authorization, Content-Type, Idempotency-Key",
      );
    }
    if (request.method === "OPTIONS") {
      response.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: "32kb" }));
  app.use(createRateLimiter());

  app.get("/api/trade/deal/health", (_request, response) => {
    response.status(200).json({ ok: true });
  });

  app.get("/api/trade/deal/ready", (_request, response) => {
    void readyCheck()
      .then(() => response.status(200).json({ ok: true }))
      .catch((error: unknown) => {
        console.error(
          "Deal database readiness check failed",
          error instanceof Error ? error.name : "UnknownError",
        );
        response.status(503).json({
          error: "NOT_READY",
          message: "The database is unavailable",
        });
      });
  });

  app.get("/api/trade/deal/safety-tips", (_request, response) => {
    response.status(200).json({ tips: safetyTips });
  });

  app.use("/api/trade/deal", createDealRouter(dealService));
  app.use("/api/trade/deal", createChatRouter(chatService));
  app.use("/api/trade/deal", createTrustRouter(trustService));
  app.use("/api/trade/deal", createNotificationRouter(notificationService));
  app.use("/api/trade/deal", createModerationRouter(moderationService));
  app.use("/api/trade/deal", createDisputeRouter(disputeService));
  app.use("/api/trade/deal", createSalesRouter(salesService));
  app.use("/api/trade/deal", createB2BRouter(b2bService));
  app.use("/api/trade/deal", createAnalyticsRouter(analyticsService));
  app.use("/api/trade/deal", createMyActivityRouter(myActivity));

  app.use((_request, response) => {
    response.status(404).json({
      error: "NOT_FOUND",
      message: "The requested endpoint was not found",
    });
  });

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

      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        error.status === 413
      ) {
        response.status(413).json({
          error: "PAYLOAD_TOO_LARGE",
          message: "Request body must not exceed 32 KB",
        });
        return;
      }

      console.error(
        "Deal API request failed",
        error instanceof Error ? error.name : "UnknownError",
      );
      response.status(500).json({
        error: "INTERNAL_SERVER_ERROR",
        message: "The request could not be completed",
      });
    },
  );

  return app;
}

export const app = createApp();
