import "./config";
import express from "express";
import { createPrismaDealService } from "./repositories/prismaDealRepository";
import { createDealRouter } from "./routes/dealRoutes";
import { DealServiceError, type DealService } from "./services/dealService";

export function createApp(dealService: DealService = createPrismaDealService()) {
  const app = express();

  app.use(express.json({ limit: "32kb" }));

  app.get("/api/trade/deal/health", (_request, response) => {
    response.status(200).json({ ok: true });
  });

  app.use("/api/trade/deal", createDealRouter(dealService));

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
