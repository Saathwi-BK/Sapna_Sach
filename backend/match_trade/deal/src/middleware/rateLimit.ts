import type { RequestHandler } from "express";

interface RateLimitWindow {
  count: number;
  resetAt: number;
}

export function createRateLimiter(
  limit = 120,
  windowMs = 60_000,
): RequestHandler {
  const windows = new Map<string, RateLimitWindow>();
  return (request, response, next) => {
    const now = Date.now();
    if (windows.size > 10_000) {
      for (const [storedKey, window] of windows) {
        if (window.resetAt <= now) windows.delete(storedKey);
      }
    }
    const key = request.ip ?? "unknown";
    let current = windows.get(key);
    if (!current || current.resetAt <= now) {
      current = { count: 0, resetAt: now + windowMs };
      windows.set(key, current);
    }
    current.count += 1;
    if (current.count > limit) {
      response.setHeader(
        "Retry-After",
        Math.max(1, Math.ceil((current.resetAt - now) / 1000)).toString(),
      );
      response.status(429).json({
        error: "RATE_LIMITED",
        message: "Too many requests. Try again shortly.",
      });
      return;
    }
    next();
  };
}
