import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AuthenticatedUser } from "../services/dealService";

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export const authenticate: RequestHandler = (
  request: Request,
  response: Response,
  next: NextFunction,
) => {
  const token = request.header("authorization")?.match(
    /^Bearer ([^:\s]+):(buyer|seller|admin)$/i,
  );

  if (!token) {
    response.status(401).json({
      error: "UNAUTHORIZED",
      message: "A valid stub bearer token is required",
    });
    return;
  }

  const role = token[2].toLowerCase();
  request.authUser = {
    userId: token[1],
    role: role === "buyer" ? "buyer" : role === "admin" ? "admin" : "seller",
  };
  next();
};
