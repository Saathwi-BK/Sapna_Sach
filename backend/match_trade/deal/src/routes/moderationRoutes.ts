import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { authenticate, requireRoles } from "../middleware/auth";
import { DealServiceError, type AuthenticatedUser } from "../services/dealService";
import type { ModerationService } from "../services/moderationService";

function asyncRoute(
  handler: (request: Request, response: Response) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

function getActor(request: Request): AuthenticatedUser {
  if (!request.authUser) {
    throw new DealServiceError(401, "UNAUTHORIZED", "Authentication is required");
  }
  return request.authUser;
}

const reportSchema = z.object({
  targetType: z.enum(["shop", "user", "listing", "need", "chat", "message"]),
  targetId: z.string().trim().min(1).max(128),
  reason: z.string().trim().min(1).max(80),
  details: z.string().trim().max(2000).optional(),
});
const statusSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"]),
});
const uuidSchema = z.string().uuid();

function getPagination(request: Request) {
  const parsed = z.object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: z.string().uuid().optional(),
  }).safeParse(request.query);
  return parsed.success ? parsed.data : null;
}

export function createModerationRouter(service: ModerationService) {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/reports",
    asyncRoute(async (request, response) => {
      const input = reportSchema.safeParse(request.body);
      if (!input.success) {
        response.status(400).json({
          error: "INVALID_REPORT",
          message: "Report details are invalid",
        });
        return;
      }
      const idempotencyKey = request.header("Idempotency-Key")?.trim();
      if (!idempotencyKey || idempotencyKey.length > 128) {
        response.status(400).json({
          error: "IDEMPOTENCY_KEY_REQUIRED",
          message: "Provide an Idempotency-Key header",
        });
        return;
      }
      const report = await service.createReport(getActor(request), {
        ...input.data,
        idempotencyKey,
      });
      response.status(201).json(report);
    }),
  );

  router.get(
    "/admin/reports",
    requireRoles("admin"),
    asyncRoute(async (request, response) => {
      const pagination = getPagination(request);
      if (!pagination) {
        response.status(400).json({
          error: "INVALID_PAGINATION",
          message: "Use a limit from 1 to 50 and a valid cursor",
        });
        return;
      }
      const result = await service.listReports(
        getActor(request),
        pagination.limit,
        pagination.cursor,
      );
      response.status(200).json(result);
    }),
  );

  router.patch(
    "/admin/reports/:id",
    requireRoles("admin"),
    asyncRoute(async (request, response) => {
      const id = uuidSchema.safeParse(request.params.id);
      const input = statusSchema.safeParse(request.body);
      if (!id.success || !input.success) {
        response.status(400).json({
          error: "INVALID_REPORT_UPDATE",
          message: "Report ID or status is invalid",
        });
        return;
      }
      const report = await service.updateReport(
        getActor(request),
        id.data,
        input.data.status,
      );
      response.status(200).json(report);
    }),
  );

  router.get(
    "/admin/flags",
    requireRoles("admin"),
    asyncRoute(async (request, response) => {
      const pagination = getPagination(request);
      if (!pagination) {
        response.status(400).json({
          error: "INVALID_PAGINATION",
          message: "Use a limit from 1 to 50 and a valid cursor",
        });
        return;
      }
      const result = await service.listFlags(
        getActor(request),
        pagination.limit,
        pagination.cursor,
      );
      response.status(200).json(result);
    }),
  );

  return router;
}
