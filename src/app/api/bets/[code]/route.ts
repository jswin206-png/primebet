import { err, json } from "@/lib/api";
import { publicTicket } from "@/lib/tickets";

export const dynamic = "force-dynamic";

// A consulta por código não revela o usuário que validou nem dados da conta.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const ticket = await publicTicket((await params).code);
  if (!ticket) return err("Bilhete não encontrado. Confira o código.", 404);
  return json({ ok: true, ticket });
}
