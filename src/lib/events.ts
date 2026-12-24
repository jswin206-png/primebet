import { and, asc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, leagues, markets, selections, sports } from "@/db/schema";
import type {
  EventDetail,
  EventListItem,
  MarketDTO,
  SportCount,
} from "@/lib/types";

const MAIN_KEYS = ["ft_1x2", "moneyline"];

type SelRow = typeof selections.$inferSelect;

function toMarket(
  m: typeof markets.$inferSelect,
  sels: SelRow[],
): MarketDTO {
  return {
    id: m.id,
    key: m.key,
    name: m.name,
    groupKey: m.groupKey,
    suspended: m.suspended,
    selections: sels
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .map((s) => ({
        id: s.id,
        key: s.key,
        name: s.name,
        odds: Number(s.odds),
        result: s.result,
      })),
  };
}

export async function listEvents(opts: {
  sport?: string;
  league?: number;
  status?: "live" | "upcoming" | "all";
  from?: Date;
  to?: Date;
  q?: string;
  limit?: number;
}): Promise<EventListItem[]> {
  const now = new Date();
  const conds = [
    opts.status === "live"
      ? eq(events.status, "live")
      : opts.status === "upcoming"
        ? eq(events.status, "scheduled")
        : or(eq(events.status, "live"), eq(events.status, "scheduled")),
  ];
  if (opts.status !== "live") {
    // pré-jogo só até 7 dias à frente; agendados que já passaram do horário ficam fora
    const from = opts.from ?? now;
    conds.push(
      or(eq(events.status, "live"), gte(events.startsAt, from))!,
    );
    conds.push(
      or(
        eq(events.status, "live"),
        lte(events.startsAt, opts.to ?? new Date(now.getTime() + 7 * 86400_000)),
      )!,
    );
  }
  if (opts.sport) conds.push(eq(events.sportId, opts.sport));
  if (opts.league) conds.push(eq(events.leagueId, opts.league));
  if (opts.q) {
    const like = `%${opts.q.replace(/[%_]/g, "")}%`;
    conds.push(
      sql`(${events.home} ILIKE ${like} OR ${events.away} ILIKE ${like} OR ${leagues.name} ILIKE ${like})`,
    );
  }

  const rows = await db
    .select({
      e: events,
      leagueName: leagues.name,
      country: leagues.country,
      leagueOrder: leagues.sortOrder,
      sportName: sports.name,
      sportIcon: sports.icon,
      sportOrder: sports.sortOrder,
    })
    .from(events)
    .innerJoin(leagues, eq(leagues.id, events.leagueId))
    .innerJoin(sports, eq(sports.id, events.sportId))
    .where(and(...conds))
    .orderBy(
      asc(sports.sortOrder),
      asc(leagues.sortOrder),
      asc(events.startsAt),
    )
    .limit(opts.limit ?? 400);

  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.e.id);

  const [mainMarkets, counts] = await Promise.all([
    db
      .select()
      .from(markets)
      .where(and(inArray(markets.eventId, ids), inArray(markets.key, MAIN_KEYS))),
    db
      .select({
        eventId: markets.eventId,
        n: sql<number>`count(*)::int`,
      })
      .from(markets)
      .where(and(inArray(markets.eventId, ids), eq(markets.suspended, false)))
      .groupBy(markets.eventId),
  ]);
  const sels = mainMarkets.length
    ? await db
        .select()
        .from(selections)
        .where(inArray(selections.marketId, mainMarkets.map((m) => m.id)))
    : [];
  const mainByEvent = new Map(
    mainMarkets.map((m) => [
      m.eventId,
      toMarket(
        m,
        sels.filter((s) => s.marketId === m.id),
      ),
    ]),
  );
  const countByEvent = new Map(counts.map((c) => [c.eventId, c.n]));

  return rows.map((r) => ({
    id: r.e.id,
    sportId: r.e.sportId,
    sportName: r.sportName,
    sportIcon: r.sportIcon,
    leagueId: r.e.leagueId,
    leagueName: r.leagueName,
    country: r.country,
    home: r.e.home,
    away: r.e.away,
    startsAt: r.e.startsAt.toISOString(),
    status: r.e.status,
    homeScore: r.e.homeScore,
    awayScore: r.e.awayScore,
    clock: r.e.clock,
    marketCount: countByEvent.get(r.e.id) ?? 0,
    main: mainByEvent.get(r.e.id) ?? null,
  }));
}

export async function getEvent(id: number): Promise<EventDetail | null> {
  const [row] = await db
    .select({
      e: events,
      leagueName: leagues.name,
      country: leagues.country,
      sportName: sports.name,
      sportIcon: sports.icon,
    })
    .from(events)
    .innerJoin(leagues, eq(leagues.id, events.leagueId))
    .innerJoin(sports, eq(sports.id, events.sportId))
    .where(eq(events.id, id))
    .limit(1);
  if (!row) return null;

  const ms = await db
    .select()
    .from(markets)
    .where(eq(markets.eventId, id))
    .orderBy(asc(markets.sortOrder), asc(markets.id));
  const sels = ms.length
    ? await db
        .select()
        .from(selections)
        .where(inArray(selections.marketId, ms.map((m) => m.id)))
    : [];

  return {
    id: row.e.id,
    sportId: row.e.sportId,
    sportName: row.sportName,
    sportIcon: row.sportIcon,
    leagueId: row.e.leagueId,
    leagueName: row.leagueName,
    country: row.country,
    home: row.e.home,
    away: row.e.away,
    startsAt: row.e.startsAt.toISOString(),
    status: row.e.status,
    homeScore: row.e.homeScore,
    awayScore: row.e.awayScore,
    clock: row.e.clock,
    markets: ms.map((m) =>
      toMarket(
        m,
        sels.filter((s) => s.marketId === m.id),
      ),
    ),
  };
}

export async function sportCounts(): Promise<SportCount[]> {
  const rows = await db
    .select({
      id: sports.id,
      name: sports.name,
      icon: sports.icon,
      sort: sports.sortOrder,
      live: sql<number>`count(*) FILTER (WHERE ${events.status} = 'live')::int`,
      total: sql<number>`count(${events.id})::int`,
    })
    .from(sports)
    .leftJoin(
      events,
      and(
        eq(events.sportId, sports.id),
        or(
          eq(events.status, "live"),
          and(
            eq(events.status, "scheduled"),
            gte(events.startsAt, new Date()),
            lte(events.startsAt, new Date(Date.now() + 7 * 86400_000)),
          ),
        ),
      ),
    )
    .groupBy(sports.id, sports.name, sports.icon, sports.sortOrder)
    .orderBy(asc(sports.sortOrder));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    live: r.live,
    total: r.total,
  }));
}
