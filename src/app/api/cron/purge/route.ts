import { err, json } from "@/lib/api";
import { purgeOldData } from "@/lib/retention";

export const dynamic = "force-dynamic";

/**
 * Limpeza mensal. Chamada pelo Vercel Cron (header Authorization: Bearer CRON_SECRET)
 * ou manualmente com o mesmo header.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return err("CRON_SECRET não configurado.", 503);
  if (req.headers.get("authorization") !== `Bearer ${secret}`)
    return err("Não autorizado", 401);
  const result = await purgeOldData();
  return json({ ok: true, ...result });
}
