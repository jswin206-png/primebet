import { err, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { validateTicket } from "@/lib/bets";
import { cleanCode } from "@/lib/tickets";

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return err("Acesso negado.", 403);
  const operator = await getCurrentUser();
  if (!operator) return err("Entre com seu usuário da banca para validar.", 401);
  const code = cleanCode((await params).code);
  if (!/^[A-Z0-9]{4,20}$/.test(code)) return err("Código inválido.");
  const result = await validateTicket(code, operator.id);
  if (result.ok) return json(result);
  return json(result, result.code === "NOT_FOUND" ? 404 : result.code === "FORBIDDEN" ? 403 : 409);
}
