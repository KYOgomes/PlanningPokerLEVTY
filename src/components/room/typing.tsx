"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { displayName, type Member } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam, useTeamEvent } from "../providers/TeamProvider";
import { Avatar } from "../ui/Avatar";

const SEND_EVERY = 150;
const EXPIRE_AFTER = 6000;

export type TypingField = "card" | "goal";

/** Manda (com limite de frequência) o que estou digitando: título de card ou meta da sprint. */
export function useTypingSender(sprintId: string, field: TypingField = "card") {
  const { me } = useAuth();
  const { send } = useTeam();
  const last = useRef({ at: 0, text: "" });
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(
    (text: string) => {
      clearTimeout(pending.current);
      if (text === last.current.text) return;
      last.current = { at: Date.now(), text };
      send({ type: "typing", sprintId, from: me.id, text, field });
    },
    [send, sprintId, me.id, field],
  );

  const onType = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, field === "goal" ? 500 : 200);
      if (!text) return flush("");
      const wait = SEND_EVERY - (Date.now() - last.current.at);
      clearTimeout(pending.current);
      if (wait <= 0) flush(text);
      else pending.current = setTimeout(() => flush(text), wait);
    },
    [flush, field],
  );

  // saiu da tela com algo digitado → avisa que parou
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => () => flushRef.current(""), []);

  return onType;
}

/** O que os outros estão digitando agora nesta sala: { memberId: texto }. */
export function useTypingOthers(sprintId: string, field: TypingField = "card") {
  const { me } = useAuth();
  const [typing, setTyping] = useState<Record<string, string>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useTeamEvent((e) => {
    if (e.type !== "typing" || e.sprintId !== sprintId || e.from === me.id || (e.field ?? "card") !== field) return;
    clearTimeout(timers.current[e.from]);
    const drop = () =>
      setTyping((t) => {
        const rest = { ...t };
        delete rest[e.from];
        return rest;
      });
    if (!e.text) return drop();
    setTyping((t) => ({ ...t, [e.from]: e.text }));
    timers.current[e.from] = setTimeout(drop, EXPIRE_AFTER);
  });

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearTimeout);
  }, []);

  return typing;
}

/** Faixa "Fulano está escrevendo um card: …" mostrada pra sala toda. */
export function TypingBanner({ typing, memberById }: { typing: Record<string, string>; memberById: (id: string) => Member | undefined }) {
  const entries = Object.entries(typing);
  if (!entries.length) return null;
  return (
    <div className="flex flex-col items-center gap-1.5">
      {entries.map(([id, text]) => {
        const m = memberById(id);
        return (
          <div
            key={id}
            className="animate-fade flex max-w-[92vw] items-center gap-2 rounded-full border border-levty-500/40 bg-navy-850/90 py-1 pr-4 pl-1 text-sm shadow-lg sm:max-w-2xl"
          >
            {m && <Avatar member={m} size={24} />}
            <span className="shrink-0 text-slate-400">
              <b className="text-white">{displayName(m)}</b> está escrevendo um card
            </span>
            <span className="truncate font-semibold text-levty-200">“{text}”</span>
            <span className="typing-dots shrink-0 text-levty-300" aria-hidden>
              <i />
              <i />
              <i />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Banner já ligado aos eventos: só ele re-renderiza a cada tecla dos outros (não a sala inteira). */
export function LiveTypingBanner({ sprintId, memberById }: { sprintId: string; memberById: (id: string) => Member | undefined }) {
  return <TypingBanner typing={useTypingOthers(sprintId)} memberById={memberById} />;
}
