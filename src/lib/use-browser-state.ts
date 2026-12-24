"use client";

import { useState, useSyncExternalStore } from "react";

// A hidratação usa o mesmo estado inicial no servidor e no navegador. Depois,
// somente alterações no storage ou na cópia em memória notificam os assinantes.
export function useBrowserState<T>(key: string, initial: T, parse: (input: unknown) => T, area: "localStorage" | "sessionStorage" = "localStorage") {
  const [store] = useState(() => {
    const listeners = new Set<() => void>();
    let snapshot = initial;
    let raw: string | null | undefined;
    let available = true;
    const read = () => {
      if (!available) return snapshot;
      try {
        const current = window[area].getItem(key);
        if (current !== raw) {
          raw = current;
          snapshot = current ? parse(JSON.parse(current)) : initial;
        }
      } catch { snapshot = initial; }
      return snapshot;
    };
    const update = (change: (current: T) => T) => {
      const next = change(read());
      if (Object.is(next, snapshot)) return;
      snapshot = next;
      try {
        raw = JSON.stringify(snapshot);
        window[area].setItem(key, raw);
      } catch { available = false; }
      listeners.forEach((notify) => notify());
    };
    const subscribe = (notify: () => void) => {
      listeners.add(notify);
      const onChange = (e: StorageEvent) => { if (e.key === key || e.key === null) notify(); };
      window.addEventListener("storage", onChange);
      return () => { listeners.delete(notify); window.removeEventListener("storage", onChange); };
    };
    return { subscribe, read, update, server: () => initial };
  });
  const value = useSyncExternalStore(store.subscribe, store.read, store.server);
  return [value, store.update] as const;
}
