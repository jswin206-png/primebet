import { NextRequest } from "next/server";
import { DEMO_MODE } from "@/lib/config";
import { demoTick } from "@/lib/demo";
import { listEvents, sportCounts } from "@/lib/events";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  if (DEMO_MODE) {
    try {
      await demoTick();
    } catch (e) {
      console.error("demoTick", e);
    }
  }
  const status = sp.get("status");
  const day = sp.get("day"); // today | tomorrow | YYYY-MM-DD (fuso de Brasília)
  let from: Date | undefined;
  let to: Date | undefined;
  if (day) {
    const base = new Date(Date.now() - 3 * 3600_000); // UTC-3
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth();
    const d = base.getUTCDate() + (day === "tomorrow" ? 1 : 0);
    const start = Date.UTC(y, m, d, 3, 0, 0);
    from = new Date(Math.max(start, Date.now()));
    to = new Date(start + 86400_000 - 1);
    if (day === "later") {
      const s = Date.UTC(y, m, base.getUTCDate() + 2, 3, 0, 0);
      from = new Date(s);
      to = new Date(s + 5 * 86400_000);
    }
  }
  const [list, counts] = await Promise.all([
    listEvents({
      sport: sp.get("sport") || undefined,
      league: sp.get("league") ? Number(sp.get("league")) : undefined,
      status: status === "live" ? "live" : status === "upcoming" ? "upcoming" : "all",
      from,
      to,
      q: sp.get("q") || undefined,
    }),
    sportCounts(),
  ]);
  return json({ ok: true, events: list, sports: counts, serverTime: Date.now() });
}
