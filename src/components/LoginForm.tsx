"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { IconArrowLeft, IconArrowRight, IconEye, IconEyeOff, IconLock, IconUser } from "@tabler/icons-react";
import { Logo } from "@/components/Logo";

export function LoginForm({ destination }: { destination: string }) {
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
      });
      const data = await response.json();
      if (!data.ok) {
        setError(data.message || "Não foi possível entrar.");
        setBusy(false);
        return;
      }
      window.location.replace(destination);
    } catch {
      setError("Falha na conexão. Tente novamente.");
      setBusy(false);
    }
  }
  return (
    <div className="login-stage">
      <Link className="login-back" href="/"><IconArrowLeft size={19}/> Voltar aos esportes</Link>
      <div className="login-wrap">
        <Logo size="lg" />
        <form className="panel login-form" onSubmit={submit}>
          <h1>Entrar</h1>
          <p>Use seu acesso da banca para validar e acompanhar bilhetes.</p>
          <label htmlFor="username">Usuário</label>
          <div className="input-field">
            <IconUser size={19} />
            <input id="username" autoComplete="username" name="username" autoCapitalize="none" spellCheck={false} maxLength={80} required placeholder="Digite seu usuário"/>
          </div>
          <label htmlFor="password">Senha</label>
          <div className="input-field">
            <IconLock size={19} />
            <input id="password" name="password" autoComplete="current-password" type={show ? "text" : "password"} maxLength={256} required placeholder="Digite sua senha"/>
            <button type="button" className="icon-button" aria-pressed={show} aria-label={show ? "Ocultar senha" : "Mostrar senha"} onClick={() => setShow(!show)}>
              {show ? <IconEyeOff size={19} /> : <IconEye size={19} />}
            </button>
          </div>
          {error && <p className="notice error" role="alert">{error}</p>}
          <button className="gold-button" type="submit" disabled={busy}>{busy ? "Entrando…" : "Entrar"}<IconArrowRight size={18} /></button>
        </form>
      </div>
    </div>
  );
}
