"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/Dialog";
import { useApp } from "@/components/AppProvider";
import { brl } from "@/lib/format";
import { parseStake } from "@/lib/rules";

export function DepositModal() {
  const { user, setUser, setDepositOpen } = useApp();
  const [amount, setAmount] = useState("100");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const close = () => setDepositOpen(false);
  if (!user) return null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/wallet/deposit", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: parseStake(amount) }),
      });
      const data = await response.json();
      if (!data.ok) { setMessage(data.message); return; }
      setUser(data.user);
      setSuccess(true);
    } catch { setMessage("Falha de conexão. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <Dialog title="Crédito de demonstração" onClose={close} busy={busy}>
    {success ? <><p className="notice success">Crédito simulado. Novo saldo: {brl(user.balance)}</p><button onClick={close} className="gold-button">Concluir</button></> :
      <form className="credit-form" onSubmit={submit}>
        <p>Simule um depósito via Pix para testar a validação. Não há transferência de dinheiro real.</p>
        <div className="input-field">R$<input inputMode="decimal" aria-label="Valor do crédito simulado" value={amount} onChange={(e) => setAmount(e.target.value)} required /></div>
        {message && <p className="notice error">{message}</p>}
        <button className="gold-button" disabled={busy}>{busy ? "Confirmando…" : "Simular depósito"}</button>
      </form>}
  </Dialog>;
}
