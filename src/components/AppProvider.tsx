"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { LIMITS } from "@/lib/config";
import { useBrowserState } from "@/lib/use-browser-state";
import type { BetMode } from "@/lib/rules";
import type { SessionUser, SlipItem } from "@/lib/types";

type Draft = { items: SlipItem[]; mode: BetMode; stake: string };
type Receipt = { code: string; stake: number; totalOdds: number; potentialReturn: number };
const start: Draft = { items: [], mode: "multiple", stake: LIMITS.minStake.toFixed(2).replace(".", ",") };
function readDraft(input: unknown): Draft {
  if (!input || typeof input !== "object") return start;
  const data = input as Partial<Draft>;
  const items = Array.isArray(data.items) ? data.items.filter((i) => i && Number.isInteger(i.selectionId) && Number.isInteger(i.eventId) && Number.isFinite(i.odds)
    && [i.eventName, i.marketName, i.selectionName].every((s) => typeof s === "string")).map((i) => ({ ...i, dir: undefined })) : [];
  const stake = typeof data.stake === "string" && data.stake ? data.stake : start.stake;
  return { items, mode: data.mode === "single" ? "single" : "multiple", stake };
}
function useAppState(initialUser: SessionUser | null) {
  const [user, setUser] = useState(initialUser);
  const [depositOpen, setDepositOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [recent, updateRecent] = useBrowserState<string[]>("pb:recent", [], (data) =>
    Array.isArray(data) ? data.filter((s) => typeof s === "string" && /^PB[A-Z0-9]+$/.test(s)) : [], "sessionStorage");
  const [{ items, mode: slipMode, stake }, update] = useBrowserState("pb_slip_v1", start, readDraft);
  const setStake = (stake: string) => update((draft) => ({ ...draft, stake }));
  const setSlipMode = (mode: BetMode) => update((draft) => ({ ...draft, mode }));

  const refreshUser = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await response.json();
      if (data.ok) setUser(data.user ?? null);
    } catch { /* Após uma desconexão, mantém o último estado conhecido até a próxima consulta. */ }
  }, []);
  const logout = useCallback(async () => {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) {
      setUser(null);
      window.location.replace("/");
    }
  }, []);
  const toggle = useCallback((item: SlipItem) => {
    setReceipts([]);
    update((draft) => {
      const selected = draft.items.some((i) => i.selectionId === item.selectionId);
      const next = selected ? draft.items.filter((i) => i.selectionId !== item.selectionId)
        : [...draft.items.filter((i) => draft.mode === "single" || i.eventId !== item.eventId), item];
      return { ...draft, items: next };
    });
  }, [update]);
  const remove = (id: number) => update((draft) => ({ ...draft, items: draft.items.filter((i) => i.selectionId !== id) }));
  const clear = () => update((draft) => ({ ...draft, items: [] }));
  const syncOdds = useCallback((prices: Map<number, number>) => {
    update((draft) => {
      let changed = false;
      const next = draft.items.map((i) => {
        const price = prices.get(i.selectionId);
        if (!price || price === i.odds) return i;
        changed = true;
        return { ...i, odds: price, dir: price > i.odds ? "up" as const : "down" as const };
      });
      return changed ? { ...draft, items: next } : draft;
    });
  }, [update]);
  return {
    user, setUser, refreshUser, logout, depositOpen, setDepositOpen, recent, updateRecent, receipts, setReceipts,
    items, toggle, remove, clear, has: (id: number) => items.some((i) => i.selectionId === id),
    slipMode, setSlipMode, stake, setStake, drawerOpen, setDrawerOpen, syncOdds,
  };
}
const AppCtx = createContext<ReturnType<typeof useAppState> | null>(null);
export function useApp() {
  const context = useContext(AppCtx);
  if (!context) throw new Error("useApp fora do AppProvider");
  return context;
}
export function AppProvider({ children, initialUser }: { children: ReactNode; initialUser: SessionUser | null }) {
  return <AppCtx.Provider value={useAppState(initialUser)}>{children}</AppCtx.Provider>;
}
