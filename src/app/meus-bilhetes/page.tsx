import { redirect } from "next/navigation";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { publicTicket, ticketHistory } from "@/lib/tickets";
import { OperatorPanel } from "@/components/OperatorPanel";

export const metadata = { title: "Central de bilhetes | PRIME BET" };
export const dynamic = "force-dynamic";

export default async function OperatorPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  const code = typeof codigo === "string" && /^[a-z0-9]{4,20}$/i.test(codigo) ? codigo.toUpperCase() : "";
  const operator = await getCurrentUser();
  if (!operator) redirect(`/entrar${code ? `?codigo=${code}` : ""}`);
  const [initial, initialTicket] = await Promise.all([ticketHistory(operator, new URLSearchParams()), code ? publicTicket(code) : null]);
  return <OperatorPanel key={code} initial={initial} operator={publicUser(operator)} initialCode={code} initialTicket={initialTicket} />;
}
