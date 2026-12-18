"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { displayName } from "@/lib/types";
import { useAuth } from "./providers/AuthProvider";
import { useTeamEvent } from "./providers/TeamProvider";
import { Avatar } from "./ui/Avatar";
import { Emoji } from "./ui/Emoji";

type Stat = { member_id: string; thrown: number; received: number; favorite: string | null };

async function fetchStats(): Promise<Stat[] | null> {
  const { data, error } = await getSupabase().from("emoji_throw_stats").select("*");
  return error ? null : ((data as Stat[]) ?? []);
}

/** Ranking de quem mais arremessou (e mais levou) emojis. */
export function ThrowRanking() {
  const { members, me } = useAuth();
  const [stats, setStats] = useState<Stat[] | null | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    fetchStats().then((s) => alive && setStats(s));
    return () => {
      alive = false;
      clearTimeout(timer.current);
    };
  }, []);

  // alguém arremessou em alguma sala → atualiza (com folga para o registro chegar no banco)
  useTeamEvent((e) => {
    if (e.type !== "emoji") return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchStats().then((s) => s && setStats(s)), 1500);
  });

  // tabela ainda não criada (migração 004) → não mostra nada
  if (stats === null) return null;

  const rows = members
    .filter((m) => m.user_id)
    .map((m) => ({ m, s: stats?.find((x) => x.member_id === m.id) ?? { thrown: 0, received: 0, favorite: null } }))
    .sort((a, b) => b.s.thrown - a.s.thrown || b.s.received - a.s.received);
  const topThrower = rows[0]?.s.thrown ? rows[0].m.id : null;
  const maxReceived = Math.max(0, ...rows.map((r) => r.s.received));
  const total = rows.reduce((n, r) => n + r.s.thrown, 0);

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-end justify-between">
        <h2 className="label mb-0">Ranking de arremessos</h2>
        {total > 0 && <span className="text-xs text-slate-500">{total} no total</span>}
      </div>
      <div className="panel divide-y divide-navy-800">
        {stats === undefined ? (
          <div className="h-32 animate-pulse" />
        ) : total === 0 ? (
          <p className="p-4 text-center text-sm text-slate-400">
            Ninguém arremessou nada ainda. Passe o mouse em alguém na sala e mande um <Emoji char="🍅" />
          </p>
        ) : (
          rows.map(({ m, s }, i) => (
            <div key={m.id} className="flex items-center gap-3 p-3">
              <span className="w-5 shrink-0 text-center text-sm font-bold text-slate-500">{i + 1}º</span>
              <Avatar member={m} size={32} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-white">
                  {displayName(m)}
                  {m.id === me.id && <span className="text-xs font-normal text-slate-500">(você)</span>}
                  {m.id === topThrower && <span title="Quem mais arremessou">👑</span>}
                  {maxReceived > 0 && s.received === maxReceived && <span title="Quem mais levou">🎯</span>}
                </p>
                <p className="text-xs text-slate-400">
                  <b className="text-slate-200">{s.thrown}</b> jogados · <b className="text-slate-200">{s.received}</b> recebidos
                </p>
              </div>
              {s.favorite && (
                <span className="flex shrink-0 flex-col items-center" title="Emoji favorito">
                  <Emoji char={s.favorite} size="26px" />
                </span>
              )}
            </div>
          ))
        )}
      </div>
      <p className="mt-2 text-[11px] text-slate-500">👑 quem mais jogou · 🎯 quem mais levou · à direita, o emoji favorito</p>
    </section>
  );
}
