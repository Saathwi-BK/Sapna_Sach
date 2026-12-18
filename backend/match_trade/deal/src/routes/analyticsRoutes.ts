import { Router, type Request, type RequestHandler, type Response } from "express";
import { authenticate } from "../middleware/auth";
import { DealServiceError } from "../services/dealService";
import type { AnalyticsService } from "../services/analyticsService";

function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

export function createAnalyticsRouter(service: AnalyticsService) {
  const router = Router();
  router.use(authenticate);

  router.get(
    "/analytics/weekly",
    asyncRoute(async (request, response) => {
      if (!request.authUser) {
        throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
      }
      const stats = await service.weekly(request.authUser.userId);
      response.status(200).json({ ...stats });
    }),
  );

  router.get(
    "/impact",
    asyncRoute(async (request, response) => {
      if (!request.authUser) {
        throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
      }
      response.status(200).json(await service.impact(request.authUser.userId));
    }),
  );

  return router;
}
