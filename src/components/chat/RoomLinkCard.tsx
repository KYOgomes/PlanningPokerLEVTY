"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getDeck } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import type { Sprint } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam } from "../providers/TeamProvider";
import { Avatar } from "../ui/Avatar";

type Info = Pick<Sprint, "id" | "name" | "goal" | "status" | "deck">;

const cache = new Map<string, Promise<Info | null>>();

function getInfo(id: string) {
  if (!cache.has(id)) {
    const load = async () => {
      const { data } = await getSupabase().from("sprints").select("id, name, goal, status, deck").eq("id", id).maybeSingle();
      return (data as Info) ?? null;
    };
    cache.set(id, load());
  }
  return cache.get(id)!;
}

/** Link de uma sala vira um cartão com nome da sprint, quem está lá e botão de entrar. */
export function RoomLinkCard({ sprintId }: { sprintId: string }) {
  const [info, setInfo] = useState<Info | null | undefined>(undefined);
  const { members } = useAuth();
  const { online } = useTeam();
  const path = usePathname();
  const here = path === `/sprint/${sprintId}`;

  useEffect(() => {
    let alive = true;
    getInfo(sprintId).then((i) => alive && setInfo(i));
    return () => {
      alive = false;
    };
  }, [sprintId]);

  if (info === null) {
    return <div className="rounded-xl border border-navy-600 p-3 text-xs text-slate-400">Sala não encontrada (foi apagada?)</div>;
  }

  const inRoom = members.filter((m) => online[m.id]?.sprintId === sprintId);

  return (
    <div className="w-64 max-w-full overflow-hidden rounded-xl border border-levty-500/40 bg-gradient-to-br from-navy-800 to-navy-900 shadow-lg shadow-black/30">
      <div className="flex items-center gap-3 p-3">
        <div className="flex h-11 w-9 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-levty-600 to-levty-400 text-lg shadow-inner">
          🃏
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-wide text-levty-300 uppercase">Sala de planning</p>
          <p className="truncate font-bold text-white">{info ? info.name : "Carregando…"}</p>
          {info && (
            <p className="truncate text-[11px] text-slate-400">
              {info.status === "closed" ? "Encerrada · " : ""}Baralho {getDeck(info.deck).name}
            </p>
          )}
        </div>
      </div>
      {info?.goal && <p className="line-clamp-2 px-3 pb-2 text-xs text-slate-300">🎯 {info.goal}</p>}
      <div className="flex items-center justify-between gap-2 border-t border-navy-700 bg-navy-950/40 px-3 py-2">
        <div className="flex items-center gap-1.5">
          {inRoom.length > 0 ? (
            <>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              <div className="flex -space-x-1.5">
                {inRoom.map((m) => (
                  <Avatar key={m.id} member={m} size={20} />
                ))}
              </div>
            </>
          ) : (
            <span className="text-[11px] text-slate-500">Ninguém na sala ainda</span>
          )}
        </div>
        {here ? (
          <span className="text-xs font-semibold text-emerald-400">Você está aqui ✓</span>
        ) : (
          <Link href={`/sprint/${sprintId}`} className="btn-primary px-3 py-1 text-xs">
            Entrar na sala →
          </Link>
        )}
      </div>
    </div>
  );
}
