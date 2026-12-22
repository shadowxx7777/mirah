import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { ApiError } from "../_core/errors";

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  // Malformed JSON bodies from express.json()
  if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "VALIDATION", message: "بيانات غير صالحة" } });
  }
  if (err && typeof err === "object" && "name" in err && (err as { name?: string }).name === "ZodError") {
    return res.status(400).json({ error: { code: "VALIDATION", message: "بيانات غير صالحة" } });
  }
  console.error("[api] unhandled error", err);
  return res.status(500).json({ error: { code: "INTERNAL", message: "حدث خطأ غير متوقع" } });
}

export function parseBody<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new ApiError(400, "VALIDATION", first ? `${first.path.join(".")}: ${first.message}` : "بيانات غير صالحة");
  }
  return result.data;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) return forwarded.split(",")[0].trim();
  return req.socket.remoteAddress ?? "unknown";
}
