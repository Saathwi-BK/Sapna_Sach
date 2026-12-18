import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import {
  hasUserRole,
  type AuthenticatedUser,
  type UserRole,
} from "../services/dealService";

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

const roles: UserRole[] = ["buyer", "seller", "both", "admin"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function decodePart(value: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Invalid JWT encoding");
  }
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
}

function parseJwt(token: string, secret: string): AuthenticatedUser | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = decodePart(parts[0]);
    const claims = decodePart(parts[1]);
    const signature = Buffer.from(parts[2], "base64url");
    const expected = createHmac("sha256", secret)
      .update(`${parts[0]}.${parts[1]}`)
      .digest();
    if (
      !isRecord(header) ||
      header.alg !== "HS256" ||
      !isRecord(claims) ||
      signature.length !== expected.length ||
      !timingSafeEqual(signature, expected)
    ) {
      return null;
    }

    const userId = claims.sub;
    const role = claims.role;
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      typeof role !== "string" ||
      !roles.includes(role as UserRole) ||
      typeof claims.exp !== "number" ||
      !Number.isFinite(claims.exp) ||
      claims.exp <= now ||
      (typeof claims.nbf === "number" && claims.nbf > now) ||
      (process.env.JWT_ISSUER !== undefined &&
        claims.iss !== process.env.JWT_ISSUER)
    ) {
      return null;
    }
    return { userId, role: role as UserRole };
  } catch {
    return null;
  }
}

function unauthorized(response: Response): void {
  response.status(401).json({
    error: "UNAUTHORIZED",
    message: "A valid bearer token is required",
  });
}

export const authenticate: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  const mode = process.env.AUTH_MODE ?? "stub";
  if (mode !== "stub" && mode !== "jwt") {
    response.status(500).json({
      error: "AUTH_CONFIGURATION_ERROR",
      message: "Authentication mode is not configured correctly",
    });
    return;
  }

  const bearer = request.header("authorization")?.match(/^Bearer ([^\s]+)$/);
  if (!bearer) {
    unauthorized(response);
    return;
  }

  if (mode === "stub") {
    const token = bearer[1].match(/^([^:\s]+):(buyer|seller|both|admin)$/i);
    if (!token) {
      unauthorized(response);
      return;
    }
    request.authUser = {
      userId: token[1],
      role: token[2].toLowerCase() as UserRole,
    };
    next();
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    response.status(500).json({
      error: "AUTH_CONFIGURATION_ERROR",
      message: "JWT authentication requires a sufficiently long secret",
    });
    return;
  }
  const user = parseJwt(bearer[1], secret);
  if (!user) {
    unauthorized(response);
    return;
  }
  request.authUser = user;
  next();
};

export function requireRoles(...requiredRoles: UserRole[]): RequestHandler {
  return (request, response, next) => {
    const actor = request.authUser;
    if (!actor) {
      response.status(401).json({
        error: "UNAUTHORIZED",
        message: "Authentication is required",
      });
      return;
    }
    if (!requiredRoles.some((role) => hasUserRole(actor, role))) {
      response.status(403).json({
        error: "FORBIDDEN",
        message: "Your role cannot access this endpoint",
      });
      return;
    }
    next();
  };
}
