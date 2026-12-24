import { and, eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { markets, selections } from "@/db/schema";
import { ODDS_FLOW } from "@/lib/config";
import type { OddsMarket } from "@/lib/odds-model";

const f2 = (n: number) => n.toFixed(2);

/**
 * Grava (upsert) os mercados e odds de um evento.
 * - `baseOdds`  = odd vinda do modelo/script
 * - `odds`      = odd pública, que preserva o ajuste causado pelo fluxo de apostas
 *                 (limitado entre 85% e 115% da odd base).
 */
export async function applyPricing(
  eventId: number,
  ms: OddsMarket[],
  opts: { prune?: boolean } = {},
) {
  if (ms.length === 0) return;

  const mRows = await db
    .insert(markets)
    .values(
      ms.map((m) => ({
        eventId,
        key: m.key,
        name: m.name,
        groupKey: m.groupKey,
        sortOrder: m.sortOrder,
        suspended: false,
      })),
    )
    .onConflictDoUpdate({
      target: [markets.eventId, markets.key],
      set: {
        name: sql`excluded.name`,
        groupKey: sql`excluded.group_key`,
        sortOrder: sql`excluded.sort_order`,
        suspended: sql`false`,
      },
    })
    .returning({ id: markets.id, key: markets.key });

  const idByKey = new Map(mRows.map((r) => [r.key, r.id]));
  const rows = ms.flatMap((m) =>
    m.selections.map((s, i) => ({
      marketId: idByKey.get(m.key)!,
      key: s.key,
      name: s.name,
      odds: f2(s.odds),
      baseOdds: f2(s.odds),
      sortOrder: i,
    })),
  );

  const lo = ODDS_FLOW.maxDrop;
  const hi = ODDS_FLOW.maxRise;
  for (let i = 0; i < rows.length; i += 400) {
    await db
      .insert(selections)
      .values(rows.slice(i, i + 400))
      .onConflictDoUpdate({
        target: [selections.marketId, selections.key],
        set: {
          name: sql`excluded.name`,
          baseOdds: sql`excluded.base_odds`,
          sortOrder: sql`excluded.sort_order`,
          odds: sql`GREATEST(1.01, ROUND(LEAST(GREATEST(excluded.base_odds * (${selections.odds} / NULLIF(${selections.baseOdds}, 0)), excluded.base_odds * ${lo}::numeric), excluded.base_odds * ${hi}::numeric), 2))`,
          updatedAt: sql`now()`,
        },
      });
  }

  if (opts.prune) {
    const keys = ms.map((m) => m.key);
    // remove mercados obsoletos que nunca foram apostados
    await db.execute(sql`
      DELETE FROM markets m
      WHERE m.event_id = ${eventId}
        AND m.key NOT IN (${sql.join(keys.map((k) => sql`${k}`), sql`, `)})
        AND NOT EXISTS (
          SELECT 1 FROM selections s
          JOIN ticket_selections ts ON ts.selection_id = s.id
          WHERE s.market_id = m.id
        )`);
    // os que têm apostas ficam suspensos até a liquidação
    await db
      .update(markets)
      .set({ suspended: true })
      .where(and(eq(markets.eventId, eventId), notInArray(markets.key, keys)));
  }

  // histórico de odds do mercado principal (só quando mudou)
  await db.execute(sql`
    INSERT INTO odds_history (selection_id, odds)
    SELECT s.id, s.odds FROM selections s
    JOIN markets m ON m.id = s.market_id
    WHERE m.event_id = ${eventId} AND m.key IN ('ft_1x2', 'moneyline')
      AND s.odds IS DISTINCT FROM (
        SELECT h.odds FROM odds_history h WHERE h.selection_id = s.id ORDER BY h.id DESC LIMIT 1
      )`);
}
