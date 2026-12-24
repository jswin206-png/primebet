"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { IconBarcode, IconBroadcast, IconStar, IconTicket, IconTrophy } from "@tabler/icons-react";
import { AppProvider, useApp } from "@/components/AppProvider";
import { FeedProvider } from "@/components/FeedProvider";
import { BetSlip } from "@/components/BetSlip";
import { DepositModal } from "@/components/DepositModal";
import { Header } from "@/components/Header";
import { Logo } from "@/components/Logo";
import { SideMenu, SportsStrip } from "@/components/SideMenu";
import { LookupBox } from "@/components/TicketLookup";
import type { SessionUser } from "@/lib/types";

function MobileNav() {
  const { items, setDrawerOpen, user } = useApp();
  const path = usePathname();
  const sp = useSearchParams();
  const live = path === "/" && sp.get("status") === "live";
  const favorites = path === "/" && sp.has("favoritos");
  const onLookup = path.startsWith("/bilhete");
  return <nav className="mobile-nav" aria-label="Navegação móvel"><div>
    <Link className={!live && !favorites && !onLookup ? "current" : ""} href="/"><IconTrophy/>Esportes</Link>
    <Link className={live ? "current" : ""} href="/?status=live"><IconBroadcast/>Ao vivo</Link>
    <button className="mobile-slip-button" onClick={() => setDrawerOpen(true)}>
      <span><IconTicket/>{items.length > 0 && <b>{items.length}</b>}</span>Cupom
    </button>
    <Link className={favorites ? "current" : ""} href="/?favoritos=1"><IconStar/>Favoritos</Link>
    <Link className={onLookup ? "current" : ""} href={user ? "/meus-bilhetes" : "/bilhete"}><IconBarcode/>Bilhetes</Link>
  </div></nav>;
}

function Rails({ lookup }: { lookup: boolean }) {
  const { drawerOpen, setDrawerOpen } = useApp();
  useEffect(() => {
    const media = matchMedia("(min-width: 940px)");
    const resize = () => { if (media.matches) setDrawerOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) setDrawerOpen(false); };
    media.addEventListener("change", resize);
    window.addEventListener("keydown", escape);
    return () => { media.removeEventListener("change", resize); window.removeEventListener("keydown", escape); };
  }, [setDrawerOpen]);
  return (
    <aside className={`right-rail${drawerOpen ? " showing" : ""}`} aria-label="Apostas">
      <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)}/>
      <div className="right-inner no-scrollbar">
        <BetSlip onClose={drawerOpen ? () => setDrawerOpen(false) : undefined}/>
        {!lookup && <LookupBox/>}
      </div>
    </aside>
  );
}

function Footer({ demo }: { demo: boolean }) {
  return <footer className="site-footer">
    <div className="site-width">
      <Logo size="sm" />
      <p>Proibido para menores de 18 anos. Jogue com responsabilidade.</p>
      {demo && <span className="demo-label">Demonstração · Jogos e saldos simulados</span>}
      <span className="age-mark">18+</span>
    </div>
  </footer>;
}

function Frame({ children, demo, demoCredit }: { children: ReactNode; demo: boolean; demoCredit: boolean }) {
  const path = usePathname();
  const { depositOpen, user } = useApp();
  if (path === "/entrar") return <main>{children}</main>;
  const operator = path === "/meus-bilhetes";
  return <FeedProvider>
    <Header demoCredit={demoCredit}/>
    {operator ? <main className="site-width operator-main">{children}</main> : <>
      <SportsStrip/>
      <div className="site-width frame-grid">
        <aside className="left-rail"><SideMenu/></aside>
        <main className="book-main">{children}</main>
        <Rails lookup={path.startsWith("/bilhete")} />
      </div>
      <MobileNav/>
    </>}
    <Footer demo={demo}/>
    {user && demoCredit && depositOpen && <DepositModal/>}
  </FeedProvider>;
}

export function Shell({ children, initialUser, demo, demoCredit }: { children: ReactNode; initialUser: SessionUser | null; demo: boolean; demoCredit: boolean }) {
  return <AppProvider initialUser={initialUser}><Frame demo={demo} demoCredit={demoCredit}>{children}</Frame></AppProvider>;
}
