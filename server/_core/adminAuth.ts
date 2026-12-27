import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { Request, Response } from "express";
import { parse as parseCookieHeader } from "cookie";
import { ENV } from "./env";

export const ADMIN_SESSION_COOKIE = "nexora_admin_session";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function verifyPassword(password: string, encodedHash: string): boolean {
  const [algorithm, salt, expectedHex] = encodedHash.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHex || !/^[a-f0-9]+$/i.test(expectedHex)) return false;
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== 64) return false;
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
}

export function getAdminCookieOptions() {
  return {
    httpOnly: true,
    secure: ENV.isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS * 1000,
  };
}

export async function createAdminSession(res: Response) {
  if (!ENV.adminSessionSecret || ENV.adminSessionSecret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET must contain at least 32 characters");
  }
  const secret = new TextEncoder().encode(ENV.adminSessionSecret);
  const token = await new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("nexora-admin")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secret);
  res.cookie(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
}

export async function isAdminSessionValid(req: Request): Promise<boolean> {
  const token = parseCookieHeader(req.headers.cookie ?? "")[ADMIN_SESSION_COOKIE];
  if (!token || !ENV.adminSessionSecret || ENV.adminSessionSecret.length < 32) return false;
  try {
    const secret = new TextEncoder().encode(ENV.adminSessionSecret);
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"], subject: "nexora-admin" });
    return payload.role === "admin";
  } catch {
    return false;
  }
}

export function clearAdminSession(res: Response) {
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    secure: ENV.isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export function checkAdminCredentials(username: string, password: string, clientKey: string): boolean {
  const now = Date.now();
  const current = attempts.get(clientKey);
  if (current && current.resetAt > now && current.count >= MAX_FAILED_ATTEMPTS) return false;
  if (current && current.resetAt <= now) attempts.delete(clientKey);

  const usernameOk = ENV.adminUsername.length > 0 && safeEqual(username, ENV.adminUsername);
  const passwordOk = ENV.adminPasswordHash.length > 0 && verifyPassword(password, ENV.adminPasswordHash);
  if (usernameOk && passwordOk) {
    attempts.delete(clientKey);
    return true;
  }

  const next = attempts.get(clientKey);
  attempts.set(clientKey, {
    count: (next?.count ?? 0) + 1,
    resetAt: next?.resetAt && next.resetAt > now ? next.resetAt : now + LOCKOUT_MS,
  });
  if (attempts.size > 10000) {
    for (const [key, value] of attempts) if (value.resetAt <= now) attempts.delete(key);
  }
  return false;
}
