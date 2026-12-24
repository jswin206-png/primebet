import { LookupView } from "@/components/TicketLookup";
import { cleanCode } from "@/lib/tickets";

export const metadata = { title: "Consultar bilhete | PRIME BET" };
export default async function LookupCodePage({ params }: { params: Promise<{ code: string }> }) {
  const code = cleanCode((await params).code).replace(/[^A-Z0-9]/g, "").slice(0, 20);
  return <LookupView key={code} code={code} />;
}
