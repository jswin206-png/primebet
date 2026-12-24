import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { transactions, users } from "@/db/schema";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { err, json } from "@/lib/api";
import { demoCredit } from "@/lib/environment";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return err("Acesso negado.", 403);
  const user = await getCurrentUser();
  if (!user) return err("Faça login para depositar.", 401);
  if (!demoCredit)
    return err("Depósito indisponível: gateway PIX não configurado.", 503);
  const body = (await req.json().catch(() => ({}))) as { amount?: number };
  const amount = Math.round(Number(body.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 5 || amount > 10000)
    return err("Valor do depósito entre R$ 5,00 e R$ 10.000,00.");

  const updated = await db.transaction(async (tx) => {
    const [u] = await tx
      .update(users)
      .set({ balance: sql`${users.balance} + ${amount.toFixed(2)}` })
      .where(eq(users.id, user.id))
      .returning();
    await tx.insert(transactions).values({
      userId: user.id,
      type: "deposit",
      amount: amount.toFixed(2),
      balanceAfter: u.balance,
      note: "Depósito PIX (ambiente de testes)",
    });
    return u;
  });
  return json({ ok: true, user: publicUser(updated) });
}
