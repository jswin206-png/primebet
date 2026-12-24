import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { tickets, ticketSelections } from "@/db/schema";
import { RETENTION_DAYS } from "@/lib/config";
import type { TicketDTO } from "@/lib/types";

type Ticket = typeof tickets.$inferSelect;
type PickRow = typeof ticketSelections.$inferSelect;

export function cleanCode(code: string) {
  return code.trim().toUpperCase().replace(/[\s-]/g, "");
}

export function ticketDTO(t: Ticket, selections: PickRow[], operatorName?: string): TicketDTO {
  return {
    id: t.id, code: t.code, mode: t.mode, stake: Number(t.stake), totalOdds: Number(t.totalOdds),
    potentialReturn: Number(t.potentialReturn), status: t.status, createdAt: t.createdAt.toISOString(),
    validatedAt: t.validatedAt?.toISOString() ?? null, validatedBy: operatorName,
    settledAt: t.settledAt?.toISOString() ?? null,
    awaitingValidation: t.channel === "pre" && !t.validatedAt && t.status === "pending",
    selections: selections.map((s) => ({
      eventName: s.eventName, marketName: s.marketName, selectionName: s.selectionName,
      odds: Number(s.odds), result: s.result, isLive: s.isLive,
    })),
  };
}

export async function publicTicket(code: string) {
  const [ticket] = await db.select().from(tickets).where(eq(tickets.code, cleanCode(code))).limit(1);
  if (!ticket) return null;
  const selections = await db.select().from(ticketSelections).where(eq(ticketSelections.ticketId, ticket.id)).orderBy(asc(ticketSelections.id));
  return ticketDTO(ticket, selections);
}

const statuses = ["pending", "won", "lost", "void"] as const;
export async function ticketHistory(user: { id: number; name: string }, params: URLSearchParams) {
  const status = statuses.find((s) => s === params.get("status"));
  const query = cleanCode(params.get("q") || "").replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const start = new Date(Date.now() - RETENTION_DAYS * 86400000);
  const scope = and(eq(tickets.validatedBy, user.id), isNotNull(tickets.validatedAt), gte(tickets.validatedAt, start),
    query ? ilike(tickets.code, `%${query}%`) : undefined);
  const counts = { all: 0, won: 0, lost: 0, pending: 0, void: 0 };
  const totals = await db.select({ status: tickets.status, n: count() }).from(tickets).where(scope).groupBy(tickets.status);
  for (const row of totals) {
    counts[row.status] = row.n;
    counts.all += row.n;
  }
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(counts[status ?? "all"] / pageSize));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get("page")) || 1)));
  const list = await db.select().from(tickets).where(and(scope, status ? eq(tickets.status, status) : undefined))
    .orderBy(desc(tickets.validatedAt), desc(tickets.id)).limit(pageSize).offset((page - 1) * pageSize);
  const picks = list.length ? await db.select().from(ticketSelections).where(inArray(ticketSelections.ticketId, list.map((t) => t.id))).orderBy(asc(ticketSelections.id)) : [];
  return { counts, pages, page, tickets: list.map((t) => ticketDTO(t, picks.filter((p) => p.ticketId === t.id), user.name)) };
}
