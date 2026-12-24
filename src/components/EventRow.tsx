"use client";

import Link from "next/link";
import { IconChevronRight, IconStar, IconStarFilled } from "@tabler/icons-react";
import { OddButton } from "@/components/OddButton";
import { useFeed } from "@/components/FeedProvider";
import { TeamMark } from "@/components/SportsArt";
import { fmtTime, matchDate } from "@/lib/format";
import type { EventListItem, SlipItem } from "@/lib/types";

export function slipItem(
  ev: { id: number; home: string; away: string; status: string },
  marketName: string,
  s: { id: number; name: string; odds: number },
): SlipItem {
  return {
    selectionId: s.id, eventId: ev.id, eventName: `${ev.home} x ${ev.away}`,
    marketName, selectionName: s.name, odds: s.odds, isLive: ev.status === "live",
  };
}

export function FavoriteButton({ eventId }: { eventId: number }) {
  const { favorites, toggleFavorite } = useFeed();
  const saved = favorites.has(eventId);
  const action = saved ? "Remover dos favoritos" : "Adicionar aos favoritos";
  return (
    <button className="favorite-toggle" type="button" aria-label={action} title={action} aria-pressed={saved} onClick={() => toggleFavorite(eventId)}>
      {saved ? <IconStarFilled size={18}/> : <IconStar size={18}/>}
    </button>
  );
}

export function EventRow({ ev }: { ev: EventListItem }) {
  const live = ev.status === "live";
  const market = ev.main;
  const three = market?.key === "ft_1x2" || market?.selections.length === 3;
  const slots = three ? ["home", "draw", "away"] : ["home", "away"];
  const labels = three ? ["1", "X", "2"] : ["1", "2"];
  const href = `/evento/${ev.id}`;
  return (
    <div className={`match-row${live ? " in-play" : ""}`}>
      <FavoriteButton eventId={ev.id} />
      <Link href={href} className="match-info" title={`${ev.home} x ${ev.away}`}>
        <div className="match-time">
          {live ? <><span className="on-air">Ao vivo</span><strong>{ev.clock}</strong></> :
            <><span>{matchDate(ev.startsAt)}</span><strong>{fmtTime(ev.startsAt)}</strong></>}
        </div>
        <div className="teams">
          {[ev.home, ev.away].map((name, i) => <div className="match-team" key={name}>
            <TeamMark name={name} sport={ev.sportId}/><span>{name}</span>{live && <b>{i === 0 ? ev.homeScore : ev.awayScore}</b>}
          </div>)}
        </div>
      </Link>
      <div className={`match-prices cols-${slots.length}`}>
        {slots.map((slot, i) => {
          const s = market?.selections.find((sel) => sel.key === slot);
          return <OddButton key={s?.id ?? slot} compact label={labels[i]} item={market && !market.suspended && s?.result === "pending" ? slipItem(ev, market.name, s) : null} />;
        })}
      </div>
      <Link className="more-markets" title="Mais mercados" aria-label={`Ver todos os mercados: ${ev.home} x ${ev.away}`} href={href}>
        {ev.marketCount > 1 ? `+${ev.marketCount - 1}` : ""}<IconChevronRight size={14}/>
      </Link>
    </div>
  );
}
