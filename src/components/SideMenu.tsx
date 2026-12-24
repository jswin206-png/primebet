"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { IconChevronDown, IconChevronRight, IconFlame, IconTrophy } from "@tabler/icons-react";
import { useFeed } from "@/components/FeedProvider";
import { Flag, SportIcon } from "@/components/SportsArt";
import { SPORTS_NAV, TOP_LEAGUES } from "@/lib/sports-nav";

function SportsList({ compact = false }: { compact?: boolean }) {
  const params = useSearchParams();
  const path = usePathname();
  const { sports, events } = useFeed();
  const live = path === "/" && params.get("status") === "live";
  const sportId = params.get("sport") || (params.get("liga") ? events?.find((e) => String(e.leagueId) === params.get("liga"))?.sportId : "");
  const count = sports.reduce((n, s) => n + (live ? s.live : s.total), 0);
  const list = sports.length ? sports : SPORTS_NAV.map((s) => ({...s, total: 0, live: 0}));
  const all = [{ id: "all", name: compact ? "Todos" : "Todos os esportes", live: count, total: count }, ...list];
  return <ul>{all.map((sport) => {
    const current = path === "/" && (sportId || "all") === sport.id;
    const sp = new URLSearchParams();
    if (sport.id !== "all") sp.set("sport", sport.id);
    if (live) sp.set("status", "live");
    return <li key={sport.id}>
      <Link aria-current={current ? "page" : undefined} className={current ? "active" : ""} href={sp.size ? `/?${sp}` : "/"}>
        <SportIcon id={sport.id} size={compact ? 18 : 20} /><span>{sport.name}</span>
        {!compact && <small>{events ? (live ? sport.live : sport.total) : ""}</small>}
      </Link>
    </li>;
  })}</ul>;
}

export function SideMenu() {
  const [expanded, setExpanded] = useState(true);
  const [leaguesOpen, setLeaguesOpen] = useState(true);
  const { events } = useFeed();
  const params = useSearchParams();
  const popular = TOP_LEAGUES.flatMap((title) => {
    const found = events?.find((event) => event.leagueName === title);
    return found ? [found] : [];
  });
  return (
    <nav className="side-menu no-scrollbar" aria-label="Esportes e competições">
      <div className="panel rail-sports">
        <button className="panel-head" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <IconTrophy size={21}/><span className="panel-title">Esportes</span><IconChevronDown className="fold" size={16}/>
        </button>
        {expanded && <SportsList/>}
      </div>
      {popular.length > 0 && <div className="panel popular-leagues">
        <button className="panel-head" aria-expanded={leaguesOpen} onClick={() => setLeaguesOpen(!leaguesOpen)}>
          <IconFlame size={21}/><span className="panel-title">Ligas populares</span><IconChevronDown className="fold" size={16}/>
        </button>
        {leaguesOpen && <ul>{popular.map((event) => <li key={event.leagueId}>
          <Link href={`/?liga=${event.leagueId}`} className={params.get("liga") === String(event.leagueId) ? "active" : ""}>
            <Flag country={event.country}/><span>{event.leagueName}</span><IconChevronRight size={14}/>
          </Link>
        </li>)}</ul>}
      </div>}
    </nav>
  );
}
export function SportsStrip() {
  return <nav aria-label="Selecionar esporte" className="sports-strip no-scrollbar"><SportsList compact /></nav>;
}
