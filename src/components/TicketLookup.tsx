"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { IconArrowLeft, IconBarcode, IconSearch, IconTicket } from "@tabler/icons-react";
import { useApp } from "@/components/AppProvider";
import { TicketCard } from "@/components/TicketCard";
import type { TicketDTO } from "@/lib/types";

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

export function LookupBox({ initialCode = "", expanded = false }: { initialCode?: string; expanded?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = normalizeCode(code);
    if (value) router.push(`/bilhete/${value}`);
  }
  return (
    <section className={expanded ? "lookup-box extended" : "panel lookup-box"}>
      <div className="lookup-title"><IconBarcode size={23} className="section-emblem" />{expanded ? <h1>Consultar bilhete</h1> : <h2 className="panel-title">Consultar bilhete</h2>}</div>
      <form onSubmit={submit}>
        <label className="input-field">
          <input value={code} aria-label="Código do bilhete" required onChange={(e) => setCode(normalizeCode(e.target.value))} placeholder="Código do bilhete" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
        </label>
        <button type="submit" aria-label="Consultar bilhete" className="gold-button"><IconSearch size={19} />{expanded && "Consultar"}</button>
      </form>
    </section>
  );
}

export function LookupView({ code = "" }: { code?: string }) {
  const { user } = useApp();
  const [ticket, setTicket] = useState<TicketDTO | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!code) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function update() {
      try {
        const response = await fetch(`/api/bets/${encodeURIComponent(code)}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!data.ok) { setError(data.message); return; }
        setError("");
        setTicket(data.ticket);
        if (data.ticket.status === "pending") timer = setTimeout(update, 15000);
      } catch {
        if (!controller.signal.aborted) setError("Falha na conexão. Consulte o bilhete novamente.");
      }
    }
    void update();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [code]);
  return (
    <div className="lookup-view">
      <Link href="/" className="back-link"><IconArrowLeft size={17} /> Voltar aos esportes</Link>
      <div className="panel lookup-content">
        <LookupBox expanded initialCode={code} />
        {error ? <p role="alert" className="notice error">{error}</p> : ticket ? (
          <>
            <TicketCard t={ticket}/>
            {ticket.awaitingValidation && <p className="notice">Pré-bilhete emitido. A aposta só será efetivada após a validação na banca.</p>}
            {ticket.awaitingValidation && user && <Link className="gold-button" href={`/meus-bilhetes?codigo=${ticket.code}`}>Validar bilhete</Link>}
          </>
        ) : <div className="blank-state"><IconTicket size={34}/>{code ? "Consultando…" : "Informe o código para ver o status e os detalhes da aposta."}</div>}
      </div>
    </div>
  );
}
