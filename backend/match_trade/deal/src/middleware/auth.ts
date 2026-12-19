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

// Part 2 tokens carry only role "user" or "admin". There is no buyer or seller
// role in the token: any signed-in user may buy and sell. Who owns a shop is
// decided from the data (shops."ownerId" = sub), and offers, chats and deals
// already check the user id against the people involved.
const tokenRoles: Record<string, UserRole> = { user: "both", admin: "admin" };
const defaultIssuer = "sapna-sach";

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
      !Object.hasOwn(tokenRoles, role) ||
      typeof claims.exp !== "number" ||
      !Number.isFinite(claims.exp) ||
      claims.exp <= now ||
      (typeof claims.nbf === "number" && claims.nbf > now) ||
      claims.iss !== (process.env.JWT_ISSUER ?? defaultIssuer)
    ) {
      return null;
    }
    return { userId, role: tokenRoles[role] };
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
  // Real tokens are the default. The fake "<id>:<role>" login only works when
  // AUTH_MODE=stub is set on purpose, and never when NODE_ENV=production.
  const mode = process.env.AUTH_MODE ?? "jwt";
  if (
    (mode !== "stub" && mode !== "jwt") ||
    (mode === "stub" && process.env.NODE_ENV === "production")
  ) {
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

  // Same secret value as Part 2 (AUTH_JWT_SECRET); JWT_SECRET is the old name.
  const secret = process.env.AUTH_JWT_SECRET ?? process.env.JWT_SECRET;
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
