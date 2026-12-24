"use client";

import { useRef, useState } from "react";
import { IconBarcode, IconCheck, IconCircleCheck, IconScan, IconSearch, IconUser } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { Dialog } from "@/components/Dialog";
import { TicketCard } from "@/components/TicketCard";
import { TicketHistory } from "@/components/TicketHistory";
import { normalizeCode } from "@/components/TicketLookup";
import { brl } from "@/lib/format";
import type { ticketHistory } from "@/lib/tickets";
import type { SessionUser, TicketDTO } from "@/lib/types";

type Props = { operator: SessionUser; initial: Awaited<ReturnType<typeof ticketHistory>>; initialCode: string; initialTicket: TicketDTO | null };

export function OperatorPanel({ operator, initial, initialCode, initialTicket }: Props) {
  const { setUser, user, recent, updateRecent, setReceipts } = useApp();
  const [code, setCode] = useState(initialCode);
  const [version, setVersion] = useState(0);
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialCode && !initialTicket ? "Bilhete não encontrado. Confira o código." : "");
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState<TicketDTO | null>(initialTicket);
  const [success, setSuccess] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  async function lookup(raw: string) {
    const value = normalizeCode(raw);
    if (!value) return;
    setFinding(true);
    setSuccess(false);
    setCode(value);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/bets/${value}`, { cache: "no-store" });
      const data = await response.json();
      if (data.ok) setTicket(data.ticket);
      else setMessage(data.message || "Bilhete não encontrado.");
    } catch { setMessage("Falha na conexão. Consulte novamente."); }
    finally { setFinding(false); }
  }

  function close() {
    if (busy) return;
    setTicket(null);
    setSuccess(false);
    setError("");
    setCode("");
    if (initialCode) window.history.replaceState(null, "", "/meus-bilhetes");
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }

  async function validate() {
    if (busy || !ticket?.awaitingValidation) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/bets/${ticket.code}/validate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (response.status === 401) {
        window.location.replace(`/entrar?codigo=${ticket.code}`);
        return;
      }
      const result = await response.json();
      if (!result.ok) {
        setError(result.message || "Não foi possível validar este bilhete.");
        return;
      }
      setUser({ ...operator, balance: result.balance });
      updateRecent((codes) => codes.filter((c) => c !== ticket.code));
      setReceipts((list) => list.filter((entry) => entry.code !== ticket.code));
      setTicket({ ...ticket, validatedAt: result.validatedAt, validatedBy: result.validatedBy, awaitingValidation: false });
      setSuccess(true);
      setVersion((n) => n + 1);
    } catch { setError("Não foi possível confirmar a resposta. Confira o código no histórico antes de tentar novamente."); }
    finally { setBusy(false); }
  }

  return (
    <div className="operator-content">
      <div className="operator-heading">
        <h1>Central de bilhetes</h1>
        <div><IconUser size={17}/>{operator.name}<span/><small>Saldo da banca</small><b>{brl(user?.balance ?? operator.balance)}</b></div>
      </div>
      <section className="validation-panel">
        <div className="validation-line">
          <div className="validation-heading">
            <span><IconScan size={29} /></span>
            <div><h2>Validar bilhete</h2><p>Consulte o código para conferir a aposta antes de validar.</p></div>
          </div>
          <form onSubmit={(event) => { event.preventDefault(); if (!finding) void lookup(code); }}>
            <label className="input-field"><IconBarcode size={21}/>
              <input ref={field} required autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="Código do bilhete" aria-label="Código do bilhete" value={code}
                onChange={(e) => { setCode(normalizeCode(e.target.value)); setMessage(""); }} />
            </label>
            <button className="gold-button" type="submit" disabled={finding}><IconSearch size={18}/>{finding ? "Buscando…" : "Consultar"}</button>
          </form>
        </div>
        {recent.length > 0 && <div className="recent-codes"><span>Emitidos nesta aba:</span>
          {recent.map((c) => <button key={c} disabled={finding} onClick={() => lookup(c)}>{c}</button>)}
        </div>}
        {message && <p role="alert" className="notice error">{message}</p>}
      </section>
      <TicketHistory key={version} initial={initial} />
      {ticket && (
        <Dialog title={success ? "Validação concluída" : "Conferir bilhete"} onClose={close} busy={busy}>
          {success && <p className="notice success" role="status"><IconCircleCheck size={19}/> Bilhete validado com sucesso.</p>}
          <TicketCard t={ticket}/>
          {!ticket.awaitingValidation && !success && <p className="notice">{ticket.validatedAt ? "Este bilhete já foi validado." : "Este bilhete não está disponível para validação."}</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
          <div className="dialog-actions">
            {ticket.awaitingValidation ? <>
              <button className="outline-button" disabled={busy} onClick={close}>Voltar</button>
              <button className="gold-button" disabled={busy} onClick={validate}><IconCheck size={18} />{busy ? "Validando…" : "Confirmar validação"}</button>
            </> : <button className="gold-button" onClick={close}>{success ? "Concluir" : "Fechar"}</button>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
