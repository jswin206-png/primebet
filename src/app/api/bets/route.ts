import { getCurrentUser } from "@/lib/auth";
import { err, json } from "@/lib/api";
import { reserveBets } from "@/lib/bets";
import { parseStake } from "@/lib/rules";
import { ticketHistory } from "@/lib/tickets";

export const dynamic = "force-dynamic";

// Emissão pública de pré-bilhetes. Só a validação autenticada efetiva uma aposta.
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return err("Acesso negado.", 403);
  if (Number(req.headers.get("content-length")) > 20000) return err("Cupom muito grande.", 413);
  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.items) || !["single", "multiple"].includes(body.mode)) return err("Cupom inválido.");
  const result = await reserveBets({ mode: body.mode, stake: parseStake(body.stake), items: body.items });
  return json(result, result.ok ? 201 : result.code === "ODDS_CHANGED" ? 409 : 422);
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return err("Entre para consultar o histórico da banca.", 401);
  return json({ ok: true, ...await ticketHistory(user, new URL(req.url).searchParams) });
}
