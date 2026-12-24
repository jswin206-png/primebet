import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/Shell";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { demoCredit } from "@/lib/environment";
import { DEMO_MODE } from "@/lib/config";
import "./globals.css";
import "./frame.css";
import "./sports.css";
import "./tickets.css";
import "./operator.css";

export const metadata: Metadata = {
  title: "PRIME BET | Apostas esportivas",
  description: "Acompanhe os jogos ao vivo e pré-jogo, monte seu cupom e consulte bilhetes na Prime Bet.",
};
export const viewport: Viewport = { themeColor: "#101113", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="pt-BR">
      <body>
        <Shell initialUser={user ? publicUser(user) : null} demo={DEMO_MODE} demoCredit={demoCredit}>{children}</Shell>
      </body>
    </html>
  );
}
