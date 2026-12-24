import { sportCounts } from "@/lib/events";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ ok: true, sports: await sportCounts() });
}
