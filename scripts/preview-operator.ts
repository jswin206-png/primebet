// Utilitário manual, nunca executado por uma requisição web ou durante o build.
// Uso local: npx tsx --env-file=.env scripts/preview-operator.ts
import { randomBytes } from "node:crypto";
import { db, pool } from "@/db";
import { users, tickets, ticketSelections, transactions } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { localDemo } from "@/lib/environment";

async function prepare() {
  if (!localDemo || process.env.ODDS_API_KEY) throw new Error("Utilitário disponível apenas para a demonstração local.");
  const password = randomBytes(9).toString("base64url");
  await db.transaction(async (tx) => {
    const [operator] = await tx.insert(users).values({
      username: "cambista", name: "Operador Prime", passwordHash: hashPassword(password),
      role: "cambista", balance: "5016.00",
    }).onConflictDoNothing().returning({ id: users.id });
    if (!operator) throw new Error("O operador já existe. Nenhuma alteração foi feita.");
    const now = Date.now();
    const example = [
      { eventName: "Liverpool x Manchester City", selectionName: "Liverpool", stake: 15, odds: 2.10, status: "void", balanceBefore: 5000 },
      { eventName: "Corinthians x São Paulo", selectionName: "Empate", stake: 10, odds: 3.45, status: "lost", balanceBefore: 5000 },
      { eventName: "Flamengo x Fluminense", selectionName: "Flamengo", stake: 25, odds: 2.04, status: "won", balanceBefore: 4990 },
    ] as const;
    await tx.insert(transactions).values({ userId: operator.id, amount: "5000", balanceAfter: "5000", type: "deposit", note: "Crédito de demonstração", createdAt: new Date(now - 5 * 86400_000) });
    for (const [idx, data] of example.entries()) {
      const time = now - (3 - idx) * 86400_000;
      const validTime = new Date(time + 90_000);
      const settledTime = new Date(time + 9000_000);
      const [t] = await tx.insert(tickets).values({
        code: "PB" + randomBytes(4).toString("hex").slice(0, 7).toUpperCase(),
        userId: operator.id, channel: "cambista", mode: "single", stake: data.stake.toFixed(2),
        totalOdds: data.odds.toFixed(2), potentialReturn: (data.stake * data.odds).toFixed(2),
        createdAt: new Date(time), validatedBy: operator.id, validatedAt: validTime, settledAt: settledTime,
        status: data.status, paidOut: data.status !== "lost",
      }).returning();
      await tx.insert(ticketSelections).values({ ticketId: t.id, eventName: data.eventName, marketName: "Resultado Final", selectionName: data.selectionName, odds: data.odds.toFixed(2), result: data.status });
      const balance = data.balanceBefore - data.stake;
      await tx.insert(transactions).values({userId: operator.id, ticketId: t.id, type: "bet", amount: (-data.stake).toFixed(2), balanceAfter: balance.toFixed(2), createdAt: validTime, note: "Bilhete de demonstração"});
      if (data.status !== "lost") {
        const credit = data.status === "void" ? data.stake : data.stake * data.odds;
        await tx.insert(transactions).values({userId: operator.id, ticketId: t.id, type: data.status === "void" ? "refund" : "win", amount: credit.toFixed(2), balanceAfter: (balance + credit).toFixed(2), createdAt: settledTime, note: "Liquidação de demonstração"});
      }
    }
  });
  console.log("Demonstração local — usuário: cambista | senha temporária:", password);
}

prepare().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
