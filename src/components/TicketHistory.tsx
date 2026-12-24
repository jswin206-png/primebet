"use client";

import { useEffect, useState } from "react";
import { IconChevronRight, IconChevronLeft, IconHistory, IconRefresh, IconSearch, IconTicket, IconX } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { Dialog } from "@/components/Dialog";
import { returnAmount, TicketCard, TicketStatus } from "@/components/TicketCard";
import { normalizeCode } from "@/components/TicketLookup";
import { brl, fmtDateTime, odd } from "@/lib/format";
import { RETENTION_DAYS } from "@/lib/config";
import type { TicketDTO } from "@/lib/types";
import type { ticketHistory } from "@/lib/tickets";

const tabs = [["all", "Todos"], ["pending", "Em aberto"], ["won", "Ganhos"], ["lost", "Perdidos"], ["void", "Cancelados"]] as const;
type History = Awaited<ReturnType<typeof ticketHistory>>;

export function TicketHistory({ initial }: { initial: History }) {
  const { refreshUser } = useApp();
  const [history, setHistory] = useState(initial);
  const [status, setStatus] = useState<keyof History["counts"]>("all");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [detail, setDetail] = useState<TicketDTO | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      const params = new URLSearchParams({ status, q: search, page: String(page) });
      try {
        const response = await fetch(`/api/bets?${params}`, { cache: "no-store", signal: controller.signal });
        if (response.status === 401) { window.location.replace("/entrar"); return; }
        const data = await response.json();
        if (!data.ok) throw new Error();
        if (controller.signal.aborted) return;
        setHistory(data);
        setError(false);
        void refreshUser();
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          timer = setTimeout(load, 30000);
        }
      }
    }
    const debounce = setTimeout(load, search ? 180 : 0);
    return () => { controller.abort(); clearTimeout(timer); clearTimeout(debounce); };
  }, [status, search, page, reload, refreshUser]);

  return (
    <section className="panel history-box">
      <div className="history-heading">
        <div><IconHistory size={23} className="section-emblem"/><h2>Histórico de bilhetes</h2><span>Últimos {RETENTION_DAYS} dias</span></div>
        <div className="history-tools">
          <label className="input-field"><IconSearch size={17} />
            <input type="search" value={search} placeholder="Buscar por código" aria-label="Buscar por código" autoComplete="off" onChange={(e) => {
              const value = normalizeCode(e.target.value);
              if (value !== search) { setLoading(true); setPage(1); setSearch(value); }
            }} />
            {search && <button aria-label="Limpar busca" onClick={() => { setPage(1); setSearch(""); }}><IconX size={14}/></button>}
          </label>
          <button aria-label="Atualizar histórico" title="Atualizar histórico" className="icon-button" onClick={() => { setLoading(true); setReload((n) => n + 1); }}><IconRefresh className={loading ? "animate-spin" : ""} size={18} /></button>
        </div>
      </div>
      <nav aria-label="Filtrar histórico" className="history-tabs no-scrollbar">
        {tabs.map(([id, label]) => <button key={id} aria-pressed={status === id} onClick={() => { if (status !== id) { setLoading(true); setPage(1); setStatus(id); } }}>
          {label}<span>{history.counts[id]}</span>
        </button>)}
      </nav>
      {error ? <p role="alert" className="notice error">Não foi possível carregar o histórico. Tente atualizar novamente.</p>
      : history.tickets.length === 0 ? <div className="blank-state"><IconTicket size={32} /><strong>Nenhum bilhete encontrado</strong><p>{search ? "Confira o código ou altere o filtro." : "Os bilhetes validados por você aparecerão aqui."}</p></div>
      : <div className={`history-list${loading ? " loading" : ""}`} aria-busy={loading}>
        <div className="history-row history-columns" aria-hidden>
          <span>Bilhete</span><span>Validação</span><span>Tipo</span><span>Valor</span><span>Cotação</span><span>Retorno</span><span>Situação</span><span/>
        </div>
        {history.tickets.map((ticket) => <button type="button" className="history-row" key={ticket.code} onClick={() => setDetail(ticket)}>
          <strong>{ticket.code}</strong>
          <span className="history-date">{fmtDateTime(ticket.validatedAt || ticket.createdAt)}</span>
          <span className="history-mode">{ticket.selections.length > 1 ? "Múltipla" : "Simples"}</span>
          <span className="history-value"><small>Valor </small>{brl(ticket.stake)}</span>
          <span className="history-odds">{odd(ticket.totalOdds)}</span>
          <span className="history-return"><small>{ticket.status === "void" ? "Estorno" : "Retorno"} </small>{brl(returnAmount(ticket))}</span>
          <TicketStatus t={ticket}/>
          <IconChevronRight size={16}/>
        </button>)}
      </div>}
      {history.pages > 1 && <div className="history-pages">
        <button className="icon-button" aria-label="Página anterior" disabled={history.page <= 1} onClick={() => setPage(history.page - 1)}><IconChevronLeft size={18} /></button>
        Página {history.page} de {history.pages}
        <button className="icon-button" aria-label="Próxima página" disabled={history.page >= history.pages} onClick={() => setPage(history.page + 1)}><IconChevronRight size={18}/></button>
      </div>}
      {detail && <Dialog title="Detalhes do bilhete" onClose={() => setDetail(null)}><TicketCard t={detail}/></Dialog>}
    </section>
  );
}
