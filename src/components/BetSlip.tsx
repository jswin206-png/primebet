"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { IconArrowRight, IconCheck, IconInfoCircle, IconTicket, IconTrash, IconX } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { Dialog } from "@/components/Dialog";
import { TicketCode } from "@/components/TicketCard";
import { LIMITS } from "@/lib/config";
import { brl, odd } from "@/lib/format";
import { checkStake, minOddText, minimumMessage, parseStake, quoteSlip } from "@/lib/rules";

type Receipt = { code: string; stake: number; totalOdds: number; potentialReturn: number };

function EmptySlipArt() {
  return (
    <svg className="empty-slip-art" width="122" height="90" viewBox="0 0 122 90" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ticket-gold" x1="42" y1="24" x2="84" y2="61" gradientUnits="userSpaceOnUse"><stop stopColor="#ffe39d"/><stop offset=".45" stopColor="#ffcc55"/><stop offset="1" stopColor="#be8422"/></linearGradient>
        <linearGradient id="ticket-face" x1="46" y1="24" x2="69" y2="62" gradientUnits="userSpaceOnUse"><stop stopColor="#49402b"/><stop offset="1" stopColor="#211f19"/></linearGradient>
      </defs>
      <circle cx="61" cy="45" r="39" stroke="#e7bd5a" strokeOpacity=".13" strokeDasharray="2 5"/>
      <g strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <g transform="rotate(12 61 45)" stroke="#8b713c"><path d="M32 36q0-4 4-4h54q4 0 4 4v9a6 6 0 0 0 0 12v9q0 4-4 4H36q-4 0-4-4v-9a6 6 0 0 0 0-12Z" fill="#272520"/><path d="M75 32v38" strokeDasharray="2 4"/></g>
        <g transform="rotate(-19 61 43)" stroke="url(#ticket-gold)" strokeWidth="2.1">
          <path d="M26 26q0-4 4-4h61q4 0 4 4v11a6.3 6.3 0 0 0 0 12v11q0 4-4 4H30q-4 0-4-4V49a6.3 6.3 0 0 0 0-12Z" fill="url(#ticket-face)"/>
          <path d="M75 22v42" strokeDasharray="2.4 5.6"/><path d="m51.5 31.5 3.7 7.3 8.1 1.3-5.9 5.7 1.4 8.2-7.3-3.9-7.4 3.9 1.5-8.2-6-5.7 8.2-1.3Z" fill="#d59e36" fillOpacity=".28"/>
        </g>
        <path d="M18 23h8m-4-4v8m76 32h6m-3-3v6m-4-45h4m-2-2v4" stroke="#cb9c3a"/>
        <path d="m30 10 2 3m-18 22 4 1m85 9 5-1M20 64l3-1" stroke="#a68443"/>
      </g>
    </svg>
  );
}

export function BetSlip({ onClose }: { onClose?: () => void }) {
  const { user, items, clear, remove, slipMode, setSlipMode, stake, setStake, syncOdds, receipts, setReceipts, updateRecent } = useApp();
  const [busy, setBusy] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [closed, setClosed] = useState<number[]>([]);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const ids = items.map((i) => i.selectionId).join(",");
  const key = `${ids}:${slipMode}:${stake}`;
  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(`/api/selections?ids=${ids}`, { cache: "no-store", signal: controller.signal });
        const { selections }: { selections: { id: number; odds: number; open: boolean }[] } = await res.json();
        if (controller.signal.aborted) return;
        syncOdds(new Map(selections.map((s) => [s.id, s.odds])));
        setClosed(ids.split(",").map(Number).filter((id) => !selections.some((s) => s.id === id && s.open)));
      } catch { /* O servidor sempre confere os preços novamente na emissão. */ }
    }
    void load();
    const timer = setInterval(load, 12000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [ids, syncOdds]);

  const amount = parseStake(stake);
  const quote = quoteSlip(slipMode, items.map((i) => i.odds), amount);
  const stakeProblem = checkStake(amount);
  const conflict = slipMode === "multiple" && new Set(items.map((i) => i.eventId)).size < items.length;
  const invalid = items.some((i) => closed.includes(i.selectionId)) ? "Remova as seleções indisponíveis para continuar."
    : conflict ? "Na múltipla, escolha apenas uma seleção de cada jogo."
    : items.length > LIMITS.maxSelections ? `O limite é de ${LIMITS.maxSelections} seleções.`
    : stakeProblem?.message || (!quote.validOdds ? minimumMessage : "");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (invalid || busy || !items.length) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/bets", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: slipMode, stake: amount, items: items.map(({ selectionId, odds }) => ({ selectionId, odds })) }),
      });
      const data = await response.json();
      if (!data.ok) {
        if (data.changes) syncOdds(new Map(data.changes.map((c: { selectionId: number; odds: number }) => [c.selectionId, c.odds])));
        setError({ key, message: data.message || "Não foi possível gerar o pré-bilhete." });
        return;
      }
      const next = data.tickets as Receipt[];
      updateRecent((recent) => [...next.map((t) => t.code), ...recent].slice(0, 20));
      clear();
      setReceipts(next);
    } catch {
      setError({ key, message: "Falha de conexão. Tente novamente." });
    } finally { setBusy(false); }
  }

  return (
    <section className="panel bet-slip" aria-label="Cupom de apostas">
      <div className="panel-head slip-heading">
        <IconTicket size={22}/><h2>Cupom de apostas</h2><span className="slip-count">{items.length}</span>
        <div className="slip-tools">
          {items.length ? <button aria-label="Limpar cupom" title="Limpar cupom" type="button" className="icon-button" onClick={clear} disabled={busy}><IconTrash size={17}/></button>
            : !receipts.length ? <button aria-label="Regras de apostas" title="Regras de apostas" className="icon-button" onClick={() => setRulesOpen(true)}><IconInfoCircle size={18}/></button> : null}
          {onClose && <button type="button" aria-label="Fechar cupom" className="icon-button" onClick={onClose}><IconX size={20}/></button>}
        </div>
      </div>
      {!items.length && receipts.length ? (
        <div className="slip-receipt" aria-live="polite">
          <span className="receipt-success"><IconCheck size={24}/></span>
          <strong>{receipts.length === 1 ? "Pré-bilhete gerado" : "Pré-bilhetes gerados"}</strong>
          <p>Apresente o código à banca para validar a aposta.</p>
          {receipts.map((t) => <div key={t.code} className="receipt-line">
            <TicketCode code={t.code}/>
            <span>{brl(t.stake)} × {odd(t.totalOdds)} = <b>{brl(t.potentialReturn)}</b></span>
            <Link href={user ? `/meus-bilhetes?codigo=${t.code}` : `/bilhete/${t.code}`} onClick={onClose}>
              {user ? "Validar bilhete" : "Consultar bilhete"} <IconArrowRight size={15}/>
            </Link>
          </div>)}
          <button type="button" className="outline-button" onClick={() => { setReceipts([]); onClose?.(); }}>Nova aposta</button>
        </div>
      ) : !items.length ? (
        <>
          <div className="slip-empty">
            <EmptySlipArt/>
            <strong>Seu cupom está vazio</strong>
            <p>Selecione uma odd para adicionar uma aposta ao seu cupom.</p>
          </div>
          <dl className="slip-minimums">
            <div><dt>Aposta mínima</dt><dd>{brl(LIMITS.minStake)}</dd></div>
            <div><dt>Odd do bilhete</dt><dd>Acima de {minOddText}</dd></div>
          </dl>
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="slip-modes">
            {(["single", "multiple"] as const).map((mode) => <button type="button" key={mode} aria-pressed={mode === slipMode} onClick={() => setSlipMode(mode)}>{mode === "single" ? "Simples" : "Múltipla"}</button>)}
          </div>
          <ul className="slip-picks">
            {items.map((i) => <li key={i.selectionId}>
              <div><p>{i.isLive && <em>Ao vivo · </em>}{i.eventName}</p><button type="button" aria-label={`Remover ${i.selectionName}`} className="icon-button" onClick={() => remove(i.selectionId)} disabled={busy}><IconX size={16}/></button></div>
              <div><strong>{i.selectionName}</strong><b className={i.dir ? `moved-${i.dir}` : ""}>{i.dir === "up" ? "↑ " : i.dir === "down" ? "↓ " : ""}{odd(i.odds)}</b></div>
              <span>{closed.includes(i.selectionId) ? <em>Mercado indisponível</em> : i.marketName}</span>
            </li>)}
          </ul>
          <div className="slip-amount">
            <label>{slipMode === "single" && items.length > 1 ? "Valor por aposta" : "Valor da aposta"}
              <span className="input-field"><span>R$</span><input aria-label="Valor da aposta" inputMode="decimal" value={stake} placeholder="0,00" onFocus={(e) => e.currentTarget.select()} maxLength={10} onChange={(e) => setStake(e.target.value)} disabled={busy}/></span>
            </label>
            <div className="quick-amounts">{[2, 5, 10, 50].map((v) => <button key={v} type="button" onClick={() => setStake(((Number.isFinite(amount) ? amount : 0) + v).toFixed(2).replace(".", ","))}>+{v}</button>)}</div>
            <dl className="slip-quote">
              {quote.totalOdds === null ? <div><dt>Total apostado</dt><dd>{brl(quote.totalStake)}</dd></div> : <div><dt>Cotação total</dt><dd>{odd(quote.totalOdds)}</dd></div>}
              <div><dt>Possível retorno</dt><dd>{invalid ? "—" : brl(quote.potentialReturn)}</dd></div>
            </dl>
            {(invalid || error?.key === key) && <p className="notice error" role="alert">{invalid || error?.message}</p>}
            <button type="submit" disabled={!!invalid || busy} className="gold-button">{busy ? "Gerando…" : quote.totalOdds === null ? "Gerar pré-bilhetes" : "Gerar pré-bilhete"}<IconArrowRight size={18} /></button>
            <button type="button" className="rules-link" onClick={() => setRulesOpen(true)}><IconInfoCircle size={15}/> Mín. {brl(LIMITS.minStake)} · Odd acima de {minOddText}</button>
          </div>
        </form>
      )}
      {rulesOpen && <Dialog title="Regras de apostas" onClose={() => setRulesOpen(false)}>
        <ul className="bet-rules">
          <li>Valor de {brl(LIMITS.minStake)} a {brl(LIMITS.maxStake)} por bilhete.</li>
          <li>Cotação acima de {minOddText}. Na simples, a regra vale para cada seleção. Na múltipla, vale para a cotação combinada.</li>
          <li>Escolha até {LIMITS.maxSelections} seleções. Na múltipla, use jogos diferentes.</li>
          <li>Retorno máximo de {brl(LIMITS.maxReturn)} por bilhete.</li>
          <li>O pré-bilhete não é uma aposta válida até ser confirmado pela banca. As cotações são conferidas na validação.</li>
        </ul>
      </Dialog>}
    </section>
  );
}
