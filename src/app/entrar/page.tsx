import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Entrar | PRIME BET" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  const code = typeof codigo === "string" && /^[A-Za-z0-9]{4,20}$/.test(codigo) ? codigo.toUpperCase() : "";
  const destination = `/meus-bilhetes${code ? `?codigo=${code}` : ""}`;
  if (await getCurrentUser()) redirect(destination);
  return <LoginForm destination={destination} />;
}
