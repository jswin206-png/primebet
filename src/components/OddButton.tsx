"use client";

import { useEffect, useRef, useState } from "react";
import { IconLock } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { odd } from "@/lib/format";
import type { SlipItem } from "@/lib/types";

type Props = { item: SlipItem | null; label?: string; compact?: boolean; disabled?: boolean };
export function OddButton({ item, label, compact, disabled }: Props) {
  const { toggle, has } = useApp();
  const price = item?.odds;
  const previous = useRef(price);
  const [move, setMove] = useState("");
  useEffect(() => {
    const last = previous.current;
    previous.current = price;
    if (price && last && last !== price) {
      setMove(price > last ? "up" : "down");
      const timeout = setTimeout(() => setMove(""), 1500);
      return () => clearTimeout(timeout);
    }
  }, [price]);
  if (!item || disabled) return <button className="odd-cell" type="button" aria-label="Mercado indisponível" disabled><IconLock size={16}/></button>;
  const active = has(item.selectionId);
  return <button type="button"
    className={`odd-cell${compact ? " compact-odd" : ""}${move ? ` price-${move}` : ""}`}
    aria-pressed={active} onClick={() => toggle(item)}
    aria-label={`${item.eventName} · ${item.selectionName} · odd ${odd(item.odds)}`}
    title={`${item.marketName} · ${item.selectionName}`}>
      {label && <span className="odd-label">{label}</span>}
      <b>{move && <small>{move === "up" ? "▲" : "▼"}</small>}{odd(item.odds)}</b>
  </button>;
}
