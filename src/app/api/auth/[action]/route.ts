import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession, getCurrentUser, isOperator, publicUser, verifyPassword } from "@/lib/auth";
import { err, json } from "@/lib/api";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ action: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { action } = await params;
  if (action !== "me") return err("Rota não encontrada.", 404);
  const user = await getCurrentUser();
  return json({ ok: true, user: user ? publicUser(user) : null });
}

export async function POST(req: Request, { params }: Ctx) {
  const { action } = await params;
  if (action !== "login" && action !== "logout") return err("Rota não encontrada.", 404);
  if (req.headers.get("sec-fetch-site") === "cross-site") return err("Acesso negado.", 403);
  if (action === "logout") {
    await destroySession();
    return json({ ok: true });
  }
  const body = await req.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password || username.length > 80 || password.length > 256) {
    return err("Informe o usuário e a senha da banca.");
  }
  const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
  if (!user || !isOperator(user) || !verifyPassword(password, user.passwordHash)) {
    return err("Usuário ou senha inválidos.", 401);
  }
  await destroySession();
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id);
  return json({ ok: true, user: publicUser(user) });
}
