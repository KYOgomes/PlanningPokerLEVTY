"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "../providers/ToastProvider";
import { Dropdown, MenuItem } from "../ui/Dropdown";
import { IconTimer } from "../ui/Icons";

const OPTIONS = [
  { label: "30 segundos", s: 30 },
  { label: "1 minuto", s: 60 },
  { label: "2 minutos", s: 120 },
  { label: "3 minutos", s: 180 },
  { label: "5 minutos", s: 300 },
];

/** Timer compartilhado: salvo na sprint, todo mundo vê o mesmo. */
export function TimerButton({ endsAt, onSet }: { endsAt: string | null; onSet: (iso: string | null) => void }) {
  const toast = useToast();
  const end = endsAt ? new Date(endsAt).getTime() : null;
  const [now, setNow] = useState(() => Date.now());
  const warned = useRef<string | null>(null);
  const active = end != null && end > now;

  useEffect(() => {
    if (!end) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      // acabou (e já passou a janela do aviso): para de atualizar
      if (t > end + 3500) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [end]);

  useEffect(() => {
    if (end && endsAt && now >= end && now - end < 3000 && warned.current !== endsAt) {
      warned.current = endsAt;
      toast({ title: "⏰ Tempo esgotado!", body: "Hora de revelar as cartas." });
    }
  }, [now, end, endsAt, toast]);

  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <Dropdown
      align="right"
      width="w-44"
      trigger={() => (
        <button
          className={`icon-btn w-auto gap-1.5 px-2.5 ${active ? (left <= 10 ? "animate-pulse text-amber-300" : "text-levty-300") : ""}`}
          title="Timer"
        >
          <IconTimer size={22} />
          {active && <span className="font-mono text-sm font-bold tabular-nums">{`${mm}:${ss}`}</span>}
        </button>
      )}
    >
      {(close) => (
        <>
          {OPTIONS.map((o) => (
            <MenuItem key={o.s} onClick={() => (close(), onSet(new Date(Date.now() + o.s * 1000).toISOString()))}>
              {o.label}
            </MenuItem>
          ))}
          {active && (
            <MenuItem danger onClick={() => (close(), onSet(null))}>
              Parar timer
            </MenuItem>
          )}
        </>
      )}
    </Dropdown>
  );
}
