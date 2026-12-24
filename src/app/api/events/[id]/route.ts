import { getEvent } from "@/lib/events";
import { err, json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n)) return err("Evento inválido", 400);
  const ev = await getEvent(n);
  if (!ev) return err("Evento não encontrado", 404);
  return json({ ok: true, event: ev });
}
