import { sql } from "drizzle-orm";
import { db } from "@/db";
import { RETENTION_DAYS } from "@/lib/config";

/**
 * Retenção de dados: tudo que completou 30 dias é apagado definitivamente
 * do banco (para não consumir o armazenamento do Neon).
 *
 *  - odds_history, transactions, sessions expiradas
 *  - tickets já liquidados (won/lost/void) – ticket_selections vão em cascata
 *  - eventos encerrados/cancelados (ou "esquecidos") com mais de 30 dias
 *    – mercados e seleções vão em cascata
 *
 * Usuários (dono, gerente, cambista) NÃO são apagados.
 */
export async function purgeOldData(days = RETENTION_DAYS) {
  const cutoff = new Date(Date.now() - days * 86400_000);
  const c = cutoff.toISOString();

  const run = async (label: string, q: ReturnType<typeof sql>) => {
    const res = await db.execute(q);
    return [label, res.rowCount ?? 0] as const;
  };

  const results = [
    await run("odds_history", sql`DELETE FROM odds_history WHERE created_at < ${c}`),
    await run("transactions", sql`DELETE FROM transactions WHERE created_at < ${c}`),
    await run(
      "tickets",
      sql`DELETE FROM tickets WHERE COALESCE(validated_at, created_at) < ${c} AND (status <> 'pending' OR channel = 'pre')`,
    ),
    await run(
      "events",
      sql`DELETE FROM events WHERE starts_at < ${c}`,
    ),
    await run("sessions", sql`DELETE FROM sessions WHERE expires_at < now()`),
  ];
  return { cutoff: c, deleted: Object.fromEntries(results) };
}
