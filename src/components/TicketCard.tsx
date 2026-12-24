"use client";

import { useState } from "react";
import { IconCheck, IconCircleMinus, IconClock, IconCopy, IconX } from "@tabler/icons-react";
import { brl, fmtFull, odd } from "@/lib/format";
import type { TicketDTO } from "@/lib/types";

const resultLabels = { pending: "Em aberto", won: "Ganho", lost: "Perdido", void: "Cancelado" };
const icons = { pending: IconClock, won: IconCheck, lost: IconX, void: IconCircleMinus };

export function TicketStatus({ t }: { t: TicketDTO }) {
  return <span className={`ticket-state state-${t.status}`}><i/>{t.awaitingValidation ? "Aguardando validação" : resultLabels[t.status]}</span>;
}
export function returnAmount(t: TicketDTO) {
  return t.status === "lost" ? 0 : t.status === "void" ? t.stake : t.potentialReturn;
}

export function TicketCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const temp = document.createElement("textarea");
      temp.style.cssText = "position:absolute;left:0;top:0;opacity:0;";
      temp.value = code;
      (document.querySelector("dialog[open]") || document.body).appendChild(temp);
      temp.select();
      const ok = document.execCommand("copy");
      temp.remove();
      if (!ok) return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return <span className="ticket-code"><b>{code}</b>
    <button className="icon-button" type="button" onClick={copy} aria-label={copied ? "Código copiado" : "Copiar código"} title={copied ? "Código copiado" : "Copiar código"}>
      {copied ? <IconCheck size={17} color="var(--green)" /> : <IconCopy size={17} />}
    </button>
  </span>;
}

export function TicketCard({ t }: { t: TicketDTO }) {
  return (
    <article className="ticket-card">
      <div className="ticket-summary">
        <div><TicketCode code={t.code} /><TicketStatus t={t}/></div>
        <p>Emitido em {fmtFull(t.createdAt)} · {t.selections.length > 1 ? "Múltipla" : "Simples"}</p>
      </div>
      <ul>
        {t.selections.map((s, i) => {
          const ResultIcon = icons[s.result];
          return <li key={i}>
            <span aria-label={resultLabels[s.result]} className={`selection-status state-${s.result}`}><ResultIcon size={16} /></span>
            <div><strong>{s.eventName}</strong><p>{s.marketName} · {s.selectionName}</p></div>
            <b>{odd(s.odds)}</b>
          </li>;
        })}
      </ul>
      <dl className="ticket-totals">
        <div><dt>Valor</dt><dd>{brl(t.stake)}</dd></div>
        <div><dt>Cotação</dt><dd>{odd(t.totalOdds)}</dd></div>
        <div><dt>{t.status === "void" ? "Estorno" : t.status === "pending" ? "Retorno possível" : "Retorno"}</dt><dd>{brl(returnAmount(t))}</dd></div>
      </dl>
      {t.validatedAt && <div className="ticket-stamp">
        <p>Validado{t.validatedBy ? <> por <strong>{t.validatedBy}</strong></> : ""} em {fmtFull(t.validatedAt)}</p>
        {t.settledAt && <p>Encerrado em {fmtFull(t.settledAt)}</p>}
      </div>}
    </article>
  );
}
