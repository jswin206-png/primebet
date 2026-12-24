import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { ticketSelections, tickets, transactions, users } from "@/db/schema";
import { quoteTicket } from "@/lib/rules";

/** Pré-bilhetes não validados nunca são apostas, nem geram estorno ou prêmio. */
export async function settleTickets(): Promise<{ settled: number }> {
  await db.execute(sql`
    UPDATE ticket_selections ts SET result = s.result
    FROM selections s, tickets t
    WHERE ts.selection_id = s.id AND t.id = ts.ticket_id
      AND t.channel <> 'pre' AND t.status = 'pending'
      AND ts.result = 'pending' AND s.result <> 'pending'`);

  const candidates = await db.execute<{ id: number }>(sql`
    SELECT t.id FROM tickets t
    WHERE t.status = 'pending' AND t.channel <> 'pre' AND (
      EXISTS (SELECT 1 FROM ticket_selections x WHERE x.ticket_id = t.id AND x.result = 'lost')
      OR NOT EXISTS (SELECT 1 FROM ticket_selections x WHERE x.ticket_id = t.id AND x.result = 'pending')
    ) LIMIT 500`);

  let settled = 0;
  for (const { id } of candidates.rows) {
    await db.transaction(async (tx) => {
      const [ticket] = await tx.select().from(tickets)
        .where(and(eq(tickets.id, id), eq(tickets.status, "pending"), ne(tickets.channel, "pre"))).for("update");
      if (!ticket) return;
      const picks = await tx.select().from(ticketSelections).where(eq(ticketSelections.ticketId, id));
      if (!picks.length) return;
      const won = picks.filter((s) => s.result === "won");
      const lost = picks.some((s) => s.result === "lost");
      if (!lost && picks.some((s) => s.result === "pending")) return;
      const status = lost ? "lost" : won.length ? "won" : "void";
      const stake = Number(ticket.stake);
      const payout = lost ? 0 : status === "void" ? stake
        : quoteTicket(won.map((s) => Number(s.odds)), stake).potentialReturn;
      const credit = ticket.channel === "web" || (ticket.channel === "cambista" && !!ticket.validatedAt);
      await tx.update(tickets).set({
        status, settledAt: new Date(), paidOut: payout > 0 && !!ticket.userId && credit,
        ...(status === "won" ? { potentialReturn: payout.toFixed(2) } : {}),
      }).where(eq(tickets.id, id));
      if (payout > 0 && ticket.userId && credit) {
        const [user] = await tx.update(users).set({ balance: sql`${users.balance} + ${payout.toFixed(2)}` })
          .where(eq(users.id, ticket.userId)).returning({ balance: users.balance });
        await tx.insert(transactions).values({
          userId: ticket.userId, type: status === "won" ? "win" : "refund",
          amount: payout.toFixed(2), balanceAfter: user.balance, ticketId: id,
          note: `${status === "won" ? "Prêmio" : "Estorno"} do bilhete ${ticket.code}`,
        });
      }
      settled++;
    });
  }
  return { settled };
}
