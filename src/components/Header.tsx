"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { IconBroadcast, IconChevronDown, IconChevronRight, IconLogout, IconSearch, IconStar, IconTicket, IconTrophy, IconUser, IconWallet, IconX } from "@tabler/icons-react";
import { Logo } from "@/components/Logo";
import { useApp } from "@/components/AppProvider";
import { useFeed, matchesQuery } from "@/components/FeedProvider";
import { SportIcon } from "@/components/SportsArt";
import { brl } from "@/lib/format";

function Search({ term }: { term: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(term);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { events } = useFeed();
  const results = query.trim() ? events?.filter((e) => matchesQuery(e, query)).slice(0, 5) ?? [] : [];
  function closeSearch() { setOpen(false); input.current?.blur(); }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.key === "Escape") closeSearch();
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !document.querySelector("dialog[open]") && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setOpen(true);
        window.requestAnimationFrame(() => input.current?.focus());
      }
    }
    function outside(e: PointerEvent) { if (!root.current?.contains(e.target as Node)) setOpen(false); }
    window.addEventListener("keydown", keyboard);
    window.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("keydown", keyboard); window.removeEventListener("pointerdown", outside); };
  }, []);
  function submit(e: FormEvent) {
    e.preventDefault();
    closeSearch();
    router.push(query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : "/");
  }
  return <div className={`search-area${open ? " is-open" : ""}`} ref={root}>
    <button aria-label={open ? "Fechar pesquisa" : "Pesquisar"} className="icon-button mobile-search" onClick={() => { setOpen(!open); if (!open) requestAnimationFrame(() => input.current?.focus()); }}>
      {open ? <IconX size={21}/> : <IconSearch size={21}/>}
    </button>
    <div className="search-popover">
      <form role="search" className="input-field site-search" onSubmit={submit}>
        <button type="submit" aria-label="Buscar jogos"><IconSearch size={18}/></button>
        <input type="search" ref={input} placeholder="Buscar jogos ou times" aria-label="Buscar jogos ou times" value={query} onChange={(e) => {setOpen(true);setQuery(e.target.value);}} autoComplete="off" onFocus={() => setOpen(true)} maxLength={100}/>
        {query ? <button type="button" aria-label="Limpar pesquisa" onClick={() => {setQuery(""); if (term) router.push("/"); else input.current?.focus();}}><IconX size={16}/></button> : <kbd>/</kbd>}
      </form>
      {open && query.trim() && <div className="search-results panel">
        {results.map((event) => <Link key={event.id} href={`/evento/${event.id}`} onClick={() => {closeSearch(); setQuery("");}}>
          <SportIcon id={event.sportId} size={18}/><div><strong>{event.home} x {event.away}</strong><small>{event.leagueName}</small></div><IconChevronRight size={15}/>
        </Link>)}
        {!results.length ? <p>Nenhum jogo encontrado.</p> : <Link className="search-full" href={`/?q=${encodeURIComponent(query.trim())}`} onClick={closeSearch}>Ver todos os resultados <IconChevronRight size={15}/></Link>}
      </div>}
    </div>
  </div>;
}

function Account({ demoCredit }: { demoCredit: boolean }) {
  const { user, logout, setDepositOpen } = useApp();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) { if (!ref.current?.contains(e.target as Node)) setMenu(false); }
    function escape(e: KeyboardEvent) { if (e.key === "Escape") setMenu(false); }
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", escape); };
  }, []);
  if (!user) return <Link href="/entrar" className="gold-button login-link"><IconUser size={18} />Entrar</Link>;
  return <div className="profile-menu" ref={ref}>
    <button type="button" className="profile-toggle" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu da conta">
      <span>{user.name.slice(0, 1).toUpperCase()}</span><b>{user.name.split(" ")[0]}</b><IconChevronDown size={15}/>
    </button>
    {menu && <div className="panel account-menu">
      <div><strong>{user.name}</strong><span>Saldo da banca: {brl(user.balance)}</span></div>
      <Link href="/meus-bilhetes" onClick={() => setMenu(false)}><IconTicket size={18}/>Central de bilhetes</Link>
      {demoCredit && <button onClick={() => { setMenu(false); setDepositOpen(true); }}><IconWallet size={18} />Crédito de teste</button>}
      <button onClick={() => {setMenu(false); void logout();}}><IconLogout size={18}/>Sair</button>
    </div>}
  </div>;
}

export function Header({ demoCredit }: { demoCredit: boolean }) {
  const { user } = useApp();
  const { sports } = useFeed();
  const path = usePathname();
  const sp = useSearchParams();
  const live = path === "/" && sp.get("status") === "live";
  const starred = path === "/" && sp.has("favoritos");
  const count = sports.reduce((n, s) => n + s.live, 0);
  const tickets = path === "/meus-bilhetes";
  return <header className="site-header">
    <div className="site-width header-inner">
      <Logo />
      <nav className="primary-nav" aria-label="Principal">
        <Link className={!live && !starred && !tickets && !path.startsWith("/bilhete") ? "current" : ""} href="/"><IconTrophy size={19}/>Esportes</Link>
        <Link className={live ? "current" : ""} href="/?status=live"><IconBroadcast size={21}/>Ao vivo{count > 0 && <span className="live-badge">{count}</span>}</Link>
        <Link className={starred ? "current" : ""} href="/?favoritos=1"><IconStar size={19}/>Favoritos</Link>
        {user && <Link href="/meus-bilhetes" className={tickets ? "current" : ""}><IconTicket size={19}/>Bilhetes</Link>}
      </nav>
      <div className="header-actions">
        <Search key={`${path}-${sp.get("q") || ""}`} term={sp.get("q") || ""}/>
        <Account demoCredit={demoCredit}/>
      </div>
    </div>
  </header>;
}
