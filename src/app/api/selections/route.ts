import { NextRequest } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { events, markets, selections } from "@/db/schema";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** Odds atualizadas + disponibilidade das seleções do cupom. */
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get("ids") ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 40);
  if (!ids.length) return json({ ok: true, selections: [] });
  const rows = await db
    .select({ s: selections, m: markets, e: events })
    .from(selections)
    .innerJoin(markets, eq(markets.id, selections.marketId))
    .innerJoin(events, eq(events.id, markets.eventId))
    .where(inArray(selections.id, ids));
  const now = Date.now();
  return json({
    ok: true,
    selections: rows.map((r) => ({
      id: r.s.id,
      odds: Number(r.s.odds),
      open:
        !r.m.suspended &&
        r.s.result === "pending" &&
        (r.e.status === "live" ||
          (r.e.status === "scheduled" && r.e.startsAt.getTime() > now)),
    })),
  });
}
