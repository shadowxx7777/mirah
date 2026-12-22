import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { ENV } from "./env";

const scryptAsync = promisify(scrypt);

/** Password hashing with built-in scrypt (no native dependencies). Format: scrypt$saltB64$hashB64 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [scheme, saltB64, hashB64] = stored.split("$");
    if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
    const salt = Buffer.from(saltB64, "base64");
    const expected = Buffer.from(hashB64, "base64");
    const derived = (await scryptAsync(password, salt, expected.length)) as Buffer;
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** Opaque high-entropy token (shown to client once; only its hash is stored). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`${ENV.ipHashSalt}:${ip}`).digest("hex");
}

export function normalizePaymentReference(ref: string): string {
  return ref.trim().toUpperCase().replace(/\s+/g, "");
}

/** Simple in-memory rate limiter (single-instance MVP; swap for Redis in multi-instance deploys). */
export class RateLimiter {
  private hits = new Map<string, { count: number; windowStart: number }>();

  constructor(
    private max: number,
    private windowMs: number,
  ) {}

  check(key: string): boolean {
    const now = Date.now();
    const entry = this.hits.get(key);
    if (!entry || now - entry.windowStart > this.windowMs) {
      this.hits.set(key, { count: 1, windowStart: now });
      return true;
    }
    entry.count += 1;
    return entry.count <= this.max;
  }

  reset(key: string) {
    this.hits.delete(key);
  }
}

export const authRateLimiter = new RateLimiter(10, 15 * 60 * 1000);
export const responseRateLimiter = new RateLimiter(30, 60 * 60 * 1000);
export const forgotRateLimiter = new RateLimiter(5, 60 * 60 * 1000);
