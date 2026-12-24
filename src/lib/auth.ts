import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { localDemo } from "@/lib/environment";
import { sessions, users, type User } from "@/db/schema";

const COOKIE = "pb_session";
const SESSION_DAYS = 14;
const secure = process.env.NODE_ENV === "production" && !process.env.INSECURE_COOKIES;
// Na prévia em iframe, mantém a sessão isolada por site de origem (CHIPS).
const partitioned = secure && localDemo;
const cookieOptions = {
  httpOnly: true, secure, path: "/", partitioned,
  sameSite: partitioned ? "none" as const : "lax" as const,
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const ref = Buffer.from(hash, "hex");
  return ref.length === test.length && timingSafeEqual(ref, test);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(sessions).values({ id: sha(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(COOKIE, token, { ...cookieOptions, expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha(token)));
  jar.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const u = rows[0]?.user;
  return u && isOperator(u) ? u : null;
}

export function publicUser(u: User) {
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    balance: Number(u.balance),
  };
}

export function isOperator(user: Pick<User, "active" | "role">) {
  return user.active && (user.role === "cambista" || user.role === "manager" || user.role === "owner");
}
