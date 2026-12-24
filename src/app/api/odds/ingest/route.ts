import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, leagues, markets, selections, sports } from "@/db/schema";
import { err, json } from "@/lib/api";
import { applyPricing } from "@/lib/pricing";
import { settleTickets } from "@/lib/settle";
import type { OddsMarket } from "@/lib/odds-model";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type InSel = { key: string; name: string; odds: number; result?: "pending" | "won" | "lost" | "void" };
type InMarket = {
  key: string;
  name: string;
  group?: string;
  sort?: number;
  suspended?: boolean;
  selections: InSel[];
};
type InEvent = {
  externalId: string;
  sport: string; // slug (futebol, basquete...)
  sportName?: string;
  sportIcon?: string;
  league: string;
  country?: string;
  home: string;
  away: string;
  startsAt: string;
  status?: "scheduled" | "live" | "finished" | "cancelled";
  homeScore?: number;
  awayScore?: number;
  clock?: string;
  minute?: number;
  markets?: InMarket[];
};

/**
 * Recebe eventos + mercados + odds do Google Apps Script.
 * Autenticação: header  x-api-key: <ODDS_API_KEY>
 *
 * Seguro para reenvio (idempotente): usa externalId para fazer upsert.
 */
export async function POST(req: Request) {
  const key = process.env.ODDS_API_KEY;
  if (!key) return err("ODDS_API_KEY não configurada no servidor.", 503);
  if (req.headers.get("x-api-key") !== key) return err("Não autorizado", 401);

  const body = (await req.json().catch(() => null)) as { events?: InEvent[] } | null;
  if (!body?.events || !Array.isArray(body.events)) return err("Payload inválido: esperado { events: [...] }");
  if (body.events.length > 500) return err("Máximo de 500 eventos por requisição.");

  let upserted = 0;
  const errors: string[] = [];

  for (const e of body.events) {
    try {
      if (!e.externalId || !e.sport || !e.league || !e.home || !e.away || !e.startsAt)
        throw new Error("campos obrigatórios ausentes");
      const startsAt = new Date(e.startsAt);
      if (Number.isNaN(startsAt.getTime())) throw new Error("startsAt inválido");

      await db
        .insert(sports)
        .values({ id: e.sport, name: e.sportName ?? e.sport, icon: e.sportIcon ?? "🏆" })
        .onConflictDoNothing();
      await db
        .insert(leagues)
        .values({ sportId: e.sport, name: e.league, country: e.country ?? null })
        .onConflictDoNothing();
      const [lg] = await db
        .select({ id: leagues.id })
        .from(leagues)
        .where(and(eq(leagues.sportId, e.sport), eq(leagues.name, e.league)))
        .limit(1);

      const status = e.status ?? "scheduled";
      const [ev] = await db
        .insert(events)
        .values({
          externalId: e.externalId,
          source: "script",
          sportId: e.sport,
          leagueId: lg.id,
          home: e.home,
          away: e.away,
          startsAt,
          status,
          homeScore: e.homeScore ?? 0,
          awayScore: e.awayScore ?? 0,
          clock: e.clock ?? null,
          minute: e.minute ?? 0,
        })
        .onConflictDoUpdate({
          target: events.externalId,
          set: {
            startsAt,
            status,
            homeScore: e.homeScore ?? 0,
            awayScore: e.awayScore ?? 0,
            clock: e.clock ?? null,
            minute: e.minute ?? 0,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: events.id });

      if (e.markets?.length) {
        const priced: OddsMarket[] = e.markets
          .filter((m) => m.selections?.length)
          .map((m, i) => ({
            key: m.key,
            name: m.name,
            groupKey: m.group ?? "main",
            sortOrder: m.sort ?? i + 1,
            selections: m.selections.map((s) => ({
              key: s.key,
              name: s.name,
              odds: Math.min(1000, Math.max(1.01, Number(s.odds))),
            })),
          }));
        await applyPricing(ev.id, priced, { prune: status === "live" });

        // suspensão e resultados enviados pelo script
        for (const m of e.markets) {
          const [row] = await db
            .select({ id: markets.id })
            .from(markets)
            .where(and(eq(markets.eventId, ev.id), eq(markets.key, m.key)))
            .limit(1);
          if (!row) continue;
          if (m.suspended !== undefined)
            await db.update(markets).set({ suspended: m.suspended }).where(eq(markets.id, row.id));
          for (const s of m.selections) {
            if (s.result && s.result !== "pending")
              await db
                .update(selections)
                .set({ result: s.result })
                .where(and(eq(selections.marketId, row.id), eq(selections.key, s.key)));
          }
        }
      }
      if (status === "finished" || status === "cancelled") {
        await db.update(markets).set({ suspended: true }).where(eq(markets.eventId, ev.id));
      }
      if (status === "cancelled") {
        await db.update(selections).set({ result: "void" }).where(sql`${selections.marketId} IN (SELECT id FROM markets WHERE event_id = ${ev.id})`);
      }
      upserted++;
    } catch (ex) {
      errors.push(`${e?.externalId ?? "?"}: ${(ex as Error).message}`);
    }
  }

  const { settled } = await settleTickets();
  return json({ ok: true, upserted, settled, errors });
}
