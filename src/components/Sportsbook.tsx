"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { IconAdjustmentsHorizontal, IconBroadcast, IconCheck, IconChevronDown, IconFlame, IconSearch, IconStar, IconTrophy, IconX } from "@tabler/icons-react";
import { Hero } from "@/components/Hero";
import { EventRow } from "@/components/EventRow";
import { matchesQuery, useFeed } from "@/components/FeedProvider";
import { Flag, SportIcon } from "@/components/SportsArt";
import { Dialog } from "@/components/Dialog";
import { TOP_LEAGUES } from "@/lib/sports-nav";
import { gameDay } from "@/lib/format";
import type { EventListItem } from "@/lib/types";

const days = [["all", "Destaques"], ["live", "Ao vivo"], ["today", "Hoje"], ["tomorrow", "Amanhã"], ["later", "Próximos dias"]] as const;
type Tab = typeof days[number][0];

function League({ list }: { list: EventListItem[] }) {
  const [expanded, setExpanded] = useState(true);
  const first = list[0];
  const three = first.main?.key === "ft_1x2" || first.main?.selections.length === 3;
  return (
    <section className="league panel">
      <button className="league-heading" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} type="button">
        <span className="league-title">
          <Flag country={first.country}/>
          <strong>{first.country && <span>{first.country} <span className="league-divider">-</span> </span>}{first.leagueName}</strong>
        </span>
        <span className={`price-labels cols-${three ? 3 : 2}`}><span>Casa</span>{three && <span>Empate</span>}<span>Fora</span></span>
        <span className="league-chevron"><IconChevronDown size={17}/></span>
      </button>
      {expanded && list.map((e) => <EventRow key={e.id} ev={e}/>)}
    </section>
  );
}

function Filters({ close }: { close: () => void }) {
  const { events, sports } = useFeed();
  const params = useSearchParams();
  const router = useRouter();
  const [sport, setSport] = useState(params.get("sport") || "");
  const [league, setLeague] = useState(params.get("liga") || "");
  const leagues = new Map((events ?? []).filter((event) => !sport || sport === event.sportId).map((event) => [event.leagueId, event.leagueName]));
  function apply(e: FormEvent) {
    e.preventDefault();
    const sp = new URLSearchParams(params.toString());
    sp.delete("sport"); sp.delete("liga");
    if (sport) sp.set("sport", sport);
    if (league) sp.set("liga", league);
    router.push(sp.size ? `/?${sp}` : "/");
    close();
  }
  return <Dialog title="Filtrar jogos" onClose={close}>
    <form className="filters-form" onSubmit={apply}>
      <label>Esporte<select value={sport} onChange={(e) => { setSport(e.target.value); setLeague(""); }}><option value="">Todos os esportes</option>{sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>Campeonato<select value={league} onChange={(e) => setLeague(e.target.value)}><option value="">Todos os campeonatos</option>{Array.from(leagues, ([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <div className="dialog-actions">
        <button type="button" className="outline-button" onClick={() => { setSport(""); setLeague(""); }}>Limpar</button>
        <button className="gold-button" type="submit"><IconCheck size={17}/>Aplicar filtros</button>
      </div>
    </form>
  </Dialog>;
}

function highlights(group: EventListItem[]) {
  // Destacar confrontos diferentes sem repetir clubes quando houver outras partidas.
  const teams = new Set<string>();
  const list: EventListItem[] = [];
  for (const e of group) {
    if (teams.has(e.home) || teams.has(e.away)) continue;
    teams.add(e.home); teams.add(e.away);
    list.push(e);
    if (list.length >= 3) break;
  }
  return list;
}

export function Sportsbook() {
  const { events, favorites, sports, error, retry } = useFeed();
  const sp = useSearchParams();
  const sport = sp.get("sport") || "";
  const q = (sp.get("q") ?? "").trim();
  const league = Number(sp.get("liga"));
  const starred = sp.has("favoritos");
  const tab: Tab = sp.get("status") === "live" ? "live" : days.find(([d]) => d === sp.get("day"))?.[0] ?? "all";
  const [filters, setFilters] = useState(false);
  const isScope = !!(q || sport || league || starred);
  const featured = !isScope && tab === "all";
  const leagueName = events?.find((e) => e.leagueId === league)?.leagueName;
  const title = q ? `Resultados para “${q}”` : starred ? "Favoritos" : league ? leagueName || "Campeonato" : sport ? sports.find((s) => s.id === sport)?.name || "Esporte" : "Ao vivo";
  const { groups, liveCount } = useMemo(() => {
    const byLeague = new Map<number, EventListItem[]>();
    let liveCount = 0;
    for (const e of events ?? []) {
      if ((sport && sport !== e.sportId) || (q && !matchesQuery(e, q)) || (league && e.leagueId !== league) || (starred && !favorites.has(e.id))) continue;
      const live = e.status === "live";
      if (live) liveCount++;
      if (tab === "live" ? !live : tab !== "all" && (live ? tab !== "today" : gameDay(e.startsAt) !== tab)) continue;
      if (!byLeague.has(e.leagueId)) byLeague.set(e.leagueId, []);
      byLeague.get(e.leagueId)!.push(e);
    }
    const priority = (name: string) => TOP_LEAGUES.includes(name) ? TOP_LEAGUES.indexOf(name) : TOP_LEAGUES.length;
    const groups = [...byLeague.values()].sort((a, b) => priority(a[0].leagueName) - priority(b[0].leagueName));
    return { groups: featured ? groups.map(highlights) : groups, liveCount };
  }, [events, sport, favorites, q, starred, tab, league, featured]);
  function href(day: Tab) {
    const params = new URLSearchParams(sp.toString());
    params.delete("day"); params.delete("status");
    if (day === "live") params.set("status", "live");
    else if (day !== "all") params.set("day", day);
    return params.size ? `/?${params}` : "/";
  }
  return (
    <div className="sportsbook">
      {!isScope && tab !== "live" ? <Hero/> : (
        <div className="scope-title">
          {q ? <IconSearch/> : starred ? <IconStar/> : league ? <IconTrophy/> : sport ? <SportIcon id={sport} size={25}/> : <IconBroadcast/>}
          <h1>{title}</h1>
          <Link href="/" className="icon-button" aria-label="Limpar filtro" title="Limpar filtro"><IconX size={19}/></Link>
        </div>
      )}
      <section id="jogos" aria-label="Jogos disponíveis">
        <div className="game-toolbar">
          <nav className="game-tabs no-scrollbar" aria-label="Período dos jogos">
            {days.map(([id, label]) => <Link key={id} scroll={false} href={href(id)} aria-current={tab === id ? "page" : undefined}>
              {id === "all" && !isScope && <IconFlame size={18} />}
              {id === "live" && <i className="live-dot"/>}
              {id === "all" && isScope ? "Todos" : id === "later" ? <span>Próximos<span className="period-extra"> dias</span></span> : label}
              {id === "live" && <small>{liveCount}</small>}
            </Link>)}
          </nav>
          <button className={`icon-button game-filter${sport || league ? " applied" : ""}`} onClick={() => setFilters(true)} aria-label="Filtrar jogos" title="Filtrar jogos"><IconAdjustmentsHorizontal size={20}/></button>
        </div>
        {filters && <Filters close={() => setFilters(false)}/>}
        {error && <div className="notice feed-error">Não foi possível atualizar os jogos. <button onClick={retry}>Tentar novamente</button></div>}
        {!events && !error ? <div className="match-skeleton" role="status" aria-label="Carregando jogos"><div/><div/><div/></div>
        : !groups.length ? <div className="panel blank-state">
          {starred ? <IconStar size={32}/> : <IconTrophy size={32}/>}
          <h2>{starred && !favorites.size ? "Você ainda não tem favoritos" : "Nenhum jogo encontrado"}</h2>
          <p>{starred && !favorites.size ? "Marque a estrela ao lado de um jogo para salvá-lo aqui." : "Tente outro período ou selecione outro esporte."}</p>
          <Link className="outline-button" href="/">Ver destaques</Link>
        </div> : <div className="league-list">{groups.map((group) => <League list={group} key={group[0].leagueId}/>)}</div>}
      </section>
    </div>
  );
}
