import { randomInt } from "node:crypto";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, markets, selections, tickets, ticketSelections, transactions, users } from "@/db/schema";
import { isOperator } from "@/lib/auth";
import { LIMITS, ODDS_FLOW } from "@/lib/config";
import { checkStake, minimumMessage, quoteTicket, type BetMode } from "@/lib/rules";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type RequestedPick = { selectionId: number; odds: number };
export type BetInput = { mode: BetMode; stake: number; items: RequestedPick[] };
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => "PB" + Array.from({ length: 7 }, () => alphabet[randomInt(alphabet.length)]).join("");
const fail = (code: string, message: string, changes?: RequestedPick[]) => ({ ok: false as const, code, message, changes });

async function readPicks(tx: Tx, input: BetInput, locking: boolean) {
  const { items, stake, mode } = input;
  const problem = checkStake(stake);
  if (problem) return fail(problem.code, problem.message);
  if (items.length === 0 || items.length > LIMITS.maxSelections) {
    return fail("COUNT", `Escolha de 1 a ${LIMITS.maxSelections} seleções.`);
  }
  if (items.some((i) => !i || !Number.isSafeInteger(i.selectionId) || i.selectionId <= 0 || i.selectionId > 2147483647 || !Number.isFinite(i.odds))) {
    return fail("INVALID", "Seleção inválida. Confira o cupom.");
  }
  const ids = items.map((i) => i.selectionId);
  if (new Set(ids).size !== ids.length) return fail("DUP", "Seleção repetida no cupom.");
  const query = tx.select({ s: selections, m: markets, e: events })
    .from(selections)
    .innerJoin(markets, eq(markets.id, selections.marketId))
    .innerJoin(events, eq(events.id, markets.eventId))
    .where(inArray(selections.id, ids))
    .orderBy(asc(events.id), asc(markets.id), asc(selections.id));
  const rows = await (locking ? query.for("update") : query);
  if (rows.length !== ids.length) return fail("CLOSED", "Uma das seleções não está mais disponível.");
  if (mode === "multiple" && new Set(rows.map((r) => r.e.id)).size !== rows.length) {
    return fail("SAME_EVENT", "Escolha somente uma seleção por jogo na múltipla.");
  }
  for (const { s, m, e } of rows) {
    if (s.result !== "pending" || !(e.status === "live" || (e.status === "scheduled" && e.startsAt.getTime() > Date.now()))) {
      return fail("CLOSED", `Apostas encerradas: ${e.home} x ${e.away}.`);
    }
    if (m.suspended) return fail("SUSPENDED", `Mercado suspenso: ${m.name} (${e.home} x ${e.away}).`);
    // jogo ao vivo sem atualização do script há 3 min: não aceita aposta com odd velha
    if (e.source === "script" && e.status === "live" && Date.now() - e.updatedAt.getTime() > 180_000) return fail("SUSPENDED", `Jogo sem atualização: ${e.home} x ${e.away}.`);
  }
  const ordered = ids.map((id) => rows.find((r) => r.s.id === id)!);
  const groups = mode === "single" ? ordered.map((row) => [row]) : [ordered];
  const quoted = groups.map((group) => ({ group, ...quoteTicket(group.map(({ s }) => Number(s.odds)), stake) }));
  const changes = ordered.flatMap(({ s }, i) => Number(s.odds) === items[i].odds ? [] : [{ selectionId: s.id, odds: Number(s.odds) }]);
  if (quoted.some((q) => !q.allowed)) return fail("ODDS_MIN", minimumMessage, changes);
  if (changes.length) return fail("ODDS_CHANGED", locking
    ? "As odds mudaram desde a emissão. Gere um novo pré-bilhete com as cotações atuais."
    : "As odds mudaram. Confira as novas cotações antes de continuar.", changes);
  return { ok: true as const, quoted };
}

// A reserva pública não movimenta saldo, não muda preços e não participa da liquidação.
export async function reserveBets(input: BetInput) {
  return db.transaction(async (tx) => {
    const checked = await readPicks(tx, input, false);
    if (!checked.ok) return checked;
    const receipts = [];
    for (const { group, totalOdds, potentialReturn } of checked.quoted) {
      let ticket: typeof tickets.$inferSelect | undefined;
      for (let attempt = 0; !ticket && attempt < 4; attempt++) {
        [ticket] = await tx.insert(tickets).values({
          code: newCode(), channel: "pre", mode: group.length === 1 ? "single" : "multiple",
          stake: input.stake.toFixed(2), totalOdds: totalOdds.toFixed(2), potentialReturn: potentialReturn.toFixed(2),
        }).onConflictDoNothing().returning();
      }
      if (!ticket) throw new Error("Falha ao emitir o código do pré-bilhete.");
      const ticketId = ticket.id;
      await tx.insert(ticketSelections).values(group.map(({ e, m, s }) => ({
        ticketId, selectionId: s.id, eventId: e.id, eventName: `${e.home} x ${e.away}`,
        marketName: m.name, selectionName: s.name, odds: s.odds, isLive: e.status === "live",
      })));
      receipts.push({ code: ticket.code, stake: input.stake, totalOdds, potentialReturn });
    }
    return { ok: true as const, tickets: receipts };
  });
}

async function applyFlow(tx: Tx, selectionId: number, marketId: number, share: number) {
  const { maxStep, stakeForMaxStep, maxDrop, maxRise } = ODDS_FLOW;
  const step = Math.min(maxStep, share / stakeForMaxStep * maxStep);
  await tx.execute(sql`
    UPDATE selections SET
      total_staked = total_staked + CASE WHEN id = ${selectionId} THEN ${share.toFixed(2)}::numeric ELSE 0 END,
      odds = CASE WHEN id = ${selectionId}
        THEN GREATEST(1.01, ROUND(GREATEST(odds * ${1 - step}::numeric, base_odds * ${maxDrop}::numeric), 2))
        ELSE ROUND(LEAST(odds * ${1 + step / 2}::numeric, base_odds * ${maxRise}::numeric), 2) END,
      updated_at = now()
    WHERE market_id = ${marketId}`);
}

// Uma única transação: nenhum débito até que o bilhete e os mercados estejam travados e conferidos.
export async function validateTicket(code: string, operatorId: number) {
  return db.transaction(async (tx) => {
    const [ticket] = await tx.select().from(tickets).where(eq(tickets.code, code)).for("update");
    if (!ticket) return fail("NOT_FOUND", "Bilhete não encontrado.");
    if (ticket.validatedAt || ticket.validatedBy || ticket.channel !== "pre" || ticket.status !== "pending") {
      return fail("ALREADY_VALIDATED", "Este bilhete já foi validado ou encerrado.");
    }
    const [user] = await tx.select().from(users).where(eq(users.id, operatorId)).for("update");
    if (!user || !isOperator(user)) return fail("FORBIDDEN", "Operador sem permissão.");
    const saved = await tx.select().from(ticketSelections).where(eq(ticketSelections.ticketId, ticket.id)).orderBy(asc(ticketSelections.id));
    if (saved.some((s) => !s.selectionId || s.result !== "pending")) return fail("CLOSED", "Há seleções encerradas neste bilhete.");
    const stake = Number(ticket.stake);
    const checked = await readPicks(tx, {
      mode: ticket.mode === "single" ? "single" : "multiple", stake,
      items: saved.map((s) => ({ selectionId: s.selectionId!, odds: Number(s.odds) })),
    }, true);
    if (!checked.ok) return checked;
    const [quote] = checked.quoted;
    if (checked.quoted.length !== 1 || quote.totalOdds !== Number(ticket.totalOdds) || quote.potentialReturn !== Number(ticket.potentialReturn)
      || quote.group.some(({e}, i) => (e.status === "live") !== saved[i].isLive || e.id !== saved[i].eventId)) {
      return fail("CHANGED", "O jogo ou a cotação mudou. Gere um novo pré-bilhete.");
    }
    if (Number(user.balance) < stake) return fail("BALANCE", "Saldo da banca insuficiente para validar este bilhete.");
    const validatedAt = new Date();
    const [updated] = await tx.update(users).set({ balance: sql`${users.balance} - ${ticket.stake}` })
      .where(eq(users.id, user.id)).returning({ balance: users.balance });
    await tx.update(tickets).set({
      userId: user.id, channel: "cambista", validatedBy: user.id, validatedAt,
    }).where(eq(tickets.id, ticket.id));
    await tx.insert(transactions).values({
      userId: user.id, type: "bet", amount: (-stake).toFixed(2), balanceAfter: updated.balance,
      ticketId: ticket.id, note: `Validação do bilhete ${ticket.code}`,
    });
    for (const { s, m } of quote.group) await applyFlow(tx, s.id, m.id, stake / quote.group.length);
    return { ok: true as const, code, balance: Number(updated.balance), validatedAt: validatedAt.toISOString(), validatedBy: user.name };
  });
}
