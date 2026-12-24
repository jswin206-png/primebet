"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconArrowLeft, IconChevronDown } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { FavoriteButton, slipItem } from "@/components/EventRow";
import { OddButton } from "@/components/OddButton";
import { Flag, TeamMark } from "@/components/SportsArt";
import { matchDate, fmtTime } from "@/lib/format";
import type { EventDetail, MarketDTO } from "@/lib/types";

const groups: Record<string, string> = {
  all: "Todos", main: "Principais", goals: "Gols", handicap: "Handicap", totals: "Totais",
  corners: "Escanteios", cards: "Cartões", score: "Placar exato",
};

function MarketCard({ ev, m, expanded }: { ev: EventDetail; m: MarketDTO; expanded: boolean }) {
  const [open, setOpen] = useState(expanded);
  const cols = m.selections.length === 3 || m.key === "correct_score" ? 3 : 2;
  const closed = m.suspended || ev.status === "cancelled" || ev.status === "finished";
  return <section className="panel market-card">
    <button onClick={() => setOpen(!open)} aria-expanded={open}>{m.name}<IconChevronDown size={17}/></button>
    {open && <div className={`cols-${cols}`}>{m.selections.map((s) => (
      <OddButton key={s.id} label={s.name} item={closed || s.result !== "pending" ? null : slipItem(ev, m.name, s)} />
    ))}</div>}
  </section>;
}

export function EventView({ id }: { id: number }) {
  const { syncOdds } = useApp();
  const [ev, setEv] = useState<EventDetail | null>(null);
  const [error, setError] = useState("");
  const [group, setGroup] = useState("all");
  useEffect(() => {
    const controller = new AbortController();
    async function update() {
      try {
        const r = await fetch(`/api/events/${id}`, { cache: "no-store", signal: controller.signal });
        const data = await r.json();
        if (controller.signal.aborted) return;
        if (!data.ok) { setError(data.message || "Jogo não encontrado."); return; }
        setEv(data.event);
        setError("");
        const map = new Map<number, number>();
        for (const market of data.event.markets as MarketDTO[]) for (const s of market.selections) map.set(s.id, s.odds);
        syncOdds(map);
      } catch { if (!controller.signal.aborted) setError("Não foi possível carregar o jogo."); }
    }
    void update();
    const timer = setInterval(update, 15000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [id, syncOdds]);
  if (error) return <div className="panel blank-state"><strong>{error}</strong><Link className="outline-button" href="/">Voltar aos jogos</Link></div>;
  if (!ev) return <div className="match-skeleton"><div/><div/></div>;
  const live = ev.status === "live";
  const score = live || ev.status === "finished";
  const markets = ev.markets.filter((m) => group === "all" || m.groupKey === group);
  return (
    <div className="game-view">
      <div><Link className="back-link" href={`/?sport=${ev.sportId}`}><IconArrowLeft size={17}/> {ev.sportName}</Link></div>
      <section className="game-hero">
        <FavoriteButton eventId={id}/>
        <div className="game-competition"><Flag country={ev.country}/>{ev.country ? `${ev.country} - ` : ""}{ev.leagueName}</div>
        <div className="game-teams">
          <div><TeamMark name={ev.home} sport={ev.sportId}/>{ev.home}</div>
          <div className="game-score">
            <b>{score ? `${ev.homeScore} : ${ev.awayScore}` : "VS"}</b>
            <span className={live ? "live-score" : ""}>{live ? `Ao vivo · ${ev.clock || ""}` : ev.status === "finished" ? "Encerrado" : ev.status === "cancelled" ? "Cancelado" : `${matchDate(ev.startsAt)} · ${fmtTime(ev.startsAt)}`}</span>
          </div>
          <div><TeamMark name={ev.away} sport={ev.sportId}/>{ev.away}</div>
        </div>
      </section>
      <div className="market-tabs no-scrollbar">
        {Object.entries(groups).map(([key, label]) => (key === "all" || ev.markets.some((m) => m.groupKey === key)) &&
          <button key={key} aria-pressed={group === key} onClick={() => setGroup(key)}>{label}</button>)}
      </div>
      {markets.map((m, i) => <MarketCard ev={ev} m={m} expanded={i < 6} key={`${group}:${m.id}`} />)}
      {!markets.length && <p className="panel blank-state">Nenhum mercado disponível.</p>}
    </div>
  );
}
