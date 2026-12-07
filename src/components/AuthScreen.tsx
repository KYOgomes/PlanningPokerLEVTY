"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/supabase";
import { LevtyWordmark } from "./ui/Brand";
import { Logo } from "./ui/Icons";

type Available = { id: string; full_name: string; color: string };

export function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-levty-600/20 blur-3xl" />
      <div className="animate-pop panel relative w-full max-w-sm bg-navy-900/90 p-7 backdrop-blur">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Logo size={48} />
          <h1 className="text-xl font-bold text-white">Planning Poker</h1>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>by</span>
            <LevtyWordmark height={13} className="text-levty-400" />
          </div>
        </div>
        <div className="mb-5 grid grid-cols-2 rounded-lg bg-navy-950 p-1 text-sm font-semibold">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md py-1.5 transition ${mode === m ? "bg-navy-700 text-white" : "text-slate-400 hover:text-white"}`}
            >
              {m === "login" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>
        {mode === "login" ? <LoginForm /> : <SignupForm onDone={() => setMode("login")} />}
      </div>
      <p className="absolute bottom-5 flex items-center gap-2 text-xs text-slate-600">
        Uso interno do time <LevtyWordmark height={10} className="text-slate-500" />
      </p>
    </main>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) setError(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="label">E-mail</label>
        <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <label className="label">Senha</label>
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <button className="btn-primary w-full" disabled={loading}>
        {loading ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

function SignupForm({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [available, setAvailable] = useState<Available[] | null>(null);
  const [memberId, setMemberId] = useState("");
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function checkCode(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/signup/available", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const json = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(json.error ?? "Erro ao validar código.");
    setAvailable(json.members);
    if (!json.members.length) setError("Todos do time já criaram conta. Use “Entrar”.");
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, memberId, nickname, email, password }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      return setError(json.error ?? "Erro ao criar conta.");
    }
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setLoading(false);
    if (error) {
      setError("Conta criada! Faça login.");
      onDone();
    }
  }

  if (!available) {
    return (
      <form onSubmit={checkCode} className="space-y-3">
        <div>
          <label className="label">Código de convite do time</label>
          <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Peça para o Caio" required autoFocus />
        </div>
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button className="btn-primary w-full" disabled={loading}>
          {loading ? "Validando…" : "Continuar"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={create} className="space-y-3">
      <div>
        <label className="label">Quem é você?</label>
        <div className="grid grid-cols-2 gap-2">
          {available.map((m) => (
            <button
              type="button"
              key={m.id}
              onClick={() => {
                setMemberId(m.id);
                if (!nickname) setNickname(m.full_name.split(" ")[0]);
              }}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition ${
                memberId === m.id ? "border-levty-400 bg-levty-400/10 text-white" : "border-navy-600 text-slate-300 hover:border-navy-500"
              }`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
              <span className="truncate">{m.full_name}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label">Apelido na sala</label>
        <input className="input" value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} required />
      </div>
      <div>
        <label className="label">E-mail</label>
        <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div>
        <label className="label">Senha</label>
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      <button className="btn-primary w-full" disabled={loading || !memberId}>
        {loading ? "Criando…" : "Criar conta"}
      </button>
    </form>
  );
}
