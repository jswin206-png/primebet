"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useBrowserState } from "@/lib/use-browser-state";
import { useApp } from "@/components/AppProvider";
import type { EventListItem, SportCount } from "@/lib/types";

export function searchable(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
export function matchesQuery(e: EventListItem, term: string) {
  return searchable(`${e.home} ${e.away} ${e.leagueName} ${e.sportName} ${e.country ?? ""}`).includes(searchable(term));
}

type Feed = {
  events: EventListItem[] | null;
  sports: SportCount[];
  error: boolean;
  retry: () => void;
  favorites: Set<number>;
  toggleFavorite: (id: number) => void;
};
const Context = createContext<Feed | null>(null);
export function useFeed() {
  const context = useContext(Context);
  if (!context) throw new Error("Feed esportivo não inicializado");
  return context;
}

// Uma consulta compartilhada mantém os contadores, a busca e a lista sincronizados.
export function FeedProvider({ children }: { children: ReactNode }) {
  const { syncOdds } = useApp();
  const [events, setEvents] = useState<EventListItem[] | null>(null);
  const [sports, setSports] = useState<SportCount[]>([]);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  const [favoriteIds, updateFavorites] = useBrowserState<number[]>("prime:favorites", [], (data) =>
    Array.isArray(data) ? data.filter(Number.isInteger) : []);
  const favorites = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const toggleFavorite = useCallback((id: number) => {
    updateFavorites((ids) => ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]);
  }, [updateFavorites]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      let ok = false;
      try {
        const res = await fetch("/api/events", { cache: "no-store", signal: controller.signal });
        const data: { events: EventListItem[]; sports: SportCount[] } = await res.json();
        if (!res.ok || !Array.isArray(data.events)) throw new Error();
        if (controller.signal.aborted) return;
        setEvents(data.events);
        setSports(data.sports);
        setError(false);
        const prices = new Map<number, number>();
        for (const event of data.events) {
          for (const selection of event.main?.selections ?? []) prices.set(selection.id, selection.odds);
        }
        syncOdds(prices);
        ok = true;
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, ok ? 20000 : 5000);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [syncOdds, version]);
  const feed = useMemo(() => ({ events, sports, error, favorites, toggleFavorite, retry: () => setVersion((n) => n + 1) }), [events, sports, error, favorites, toggleFavorite]);
  return <Context.Provider value={feed}>{children}</Context.Provider>;
}
