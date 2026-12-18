"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cardPoints, getDeck } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import { displayName, isAdmin, type Sprint } from "@/lib/types";
import { useAuth } from "./providers/AuthProvider";
import { useTeam, useTeamEvent } from "./providers/TeamProvider";
import { nextSprintName, SprintFormModal } from "./SprintFormModal";
import { ThrowRanking } from "./ThrowRanking";
import { TopBar } from "./TopBar";
import { Avatar } from "./ui/Avatar";
import { DeleteSprintModal } from "./DeleteSprintModal";
import { HeroTitle } from "./HeroTitle";
import { ScrollToHistory } from "./ScrollToHistory";
import { IconChevronDown, IconEdit, IconPlus, IconTrash } from "./ui/Icons";
import { closeFields, confirmCloseSprint } from "@/lib/closeSprint";

type Stats = { points: number; estimated: number; total: number; objDone: number; objTotal: number };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-navy-800">
      <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-400" : "bg-levty-400"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

type LobbyData = { sprints: Sprint[]; names: Pick<Sprint, "name">[]; stats: Record<string, Stats> };

async function fetchLobby(): Promise<LobbyData> {
  const sb = getSupabase();
  const [{ data: s }, { data: names }] = await Promise.all([
    sb.from("sprints").select("*").eq("status", "active").order("created_at", { ascending: false }),
    sb.from("sprints").select("name"),
  ]);
  const active = (s as Sprint[]) ?? [];
  const ids = active.map((x) => x.id);
  const stats: Record<string, Stats> = {};
  if (ids.length) {
    const [{ data: st }, { data: ob }] = await Promise.all([
      sb.from("stories").select("sprint_id, status, final_estimate").in("sprint_id", ids),
      sb.from("sprint_objectives").select("sprint_id, done").in("sprint_id", ids),
    ]);
    for (const id of ids) stats[id] = { points: 0, estimated: 0, total: 0, objDone: 0, objTotal: 0 };
    st?.forEach((r) => {
      const x = stats[r.sprint_id];
      x.total++;
      if (r.status === "estimated") {
        x.estimated++;
        x.points += cardPoints(r.final_estimate) ?? 0;
      }
    });
    ob?.forEach((r) => {
      const x = stats[r.sprint_id];
      x.objTotal++;
      if (r.done) x.objDone++;
    });
  }
  return { sprints: active, names: names ?? [], stats };
}

export function Lobby() {
  const { me, members } = useAuth();
  const { online, setLocation, send } = useTeam();
  const [lobby, setLobby] = useState<LobbyData | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Sprint | null>(null);
  const [editing, setEditing] = useState<Sprint | null>(null);
  // cards de sprint "planejamento concluído" abertos (mostram o "Encerrar sprint")
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  async function closeSprint(s: Sprint) {
    if (!confirmCloseSprint(s)) return;
    const { error } = await getSupabase().from("sprints").update(closeFields()).eq("id", s.id);
    if (error) return alert(`Não deu para encerrar: ${error.message}`);
    send({ type: "sync", sprintId: s.id });
    load();
  }

  useEffect(() => setLocation(null, null), [setLocation]);

  const load = useCallback(() => fetchLobby().then(setLobby), []);

  useEffect(() => {
    let alive = true;
    fetchLobby().then((d) => alive && setLobby(d));
    return () => {
      alive = false;
    };
  }, []);
  // várias mudanças seguidas (ex.: todo mundo votando) viram um recarregamento só
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useTeamEvent((e) => {
    if (e.type !== "sync") return;
    if (reloadTimer.current) clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(load, 300);
  });
  useEffect(() => () => void (reloadTimer.current && clearTimeout(reloadTimer.current)), []);

  const others = members.filter((m) => m.id !== me.id);
  const sprints = lobby?.sprints ?? null;
  const stats = lobby?.stats ?? {};
  const allNames = lobby?.names ?? [];

  return (
    <div className="min-h-dvh">
      <TopBar />
      <section className="pt-6 sm:pt-10" aria-label="Planning Poker">
        <HeroTitle />
      </section>
      <main className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">
              {greeting()}, {displayName(me)} 👋
            </h1>
            <p className="mt-1 text-slate-400">Bora estimar? Escolha uma sprint ou crie uma nova.</p>
          </div>
          <button className="btn-primary px-5 py-2.5" onClick={() => setCreating(true)}>
            <IconPlus size={18} /> Nova sprint
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <section>
            <h2 className="label mb-3">Sprints ativas</h2>
            {!sprints ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="panel h-48 animate-pulse" />
                ))}
              </div>
            ) : sprints.length === 0 ? (
              <button
                onClick={() => setCreating(true)}
                className="panel flex w-full flex-col items-center gap-2 border-dashed p-10 text-slate-400 transition hover:border-levty-500 hover:text-white"
              >
                <span className="text-4xl">🃏</span>
                <span className="font-semibold">Nenhuma sprint ativa — criar a primeira</span>
              </button>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {sprints.map((s) => {
                  const st = stats[s.id];
                  const inRoom = members.filter((m) => online[m.id]?.sprintId === s.id);
                  return (
                    <Link
                      key={s.id}
                      href={`/sprint/${s.id}`}
                      className="panel group flex flex-col gap-4 p-5 transition hover:-translate-y-0.5 hover:border-levty-500/60 hover:bg-navy-900"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-bold text-white">{s.name}</h3>
                          <p className="text-xs text-slate-500">Baralho {getDeck(s.deck).name}</p>
                          {s.planning_done_at && (
                            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                              ✅ Planejamento concluído
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {inRoom.length > 0 && (
                            <div className="flex items-center gap-1.5">
                              <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                              </span>
                              <div className="flex -space-x-2">
                                {inRoom.map((m) => (
                                  <Avatar key={m.id} member={m} size={24} />
                                ))}
                              </div>
                            </div>
                          )}
                          {s.planning_done_at && (
                            <>
                              <button
                                type="button"
                                title="Editar sprint"
                                aria-label={`Editar ${s.name}`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-navy-800 hover:text-white"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditing(s);
                                }}
                              >
                                <IconEdit size={16} />
                              </button>
                              <button
                                type="button"
                                title={expanded[s.id] ? "Menos opções" : "Mais opções"}
                                aria-expanded={!!expanded[s.id]}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-navy-800 hover:text-white"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setExpanded((x) => ({ ...x, [s.id]: !x[s.id] }));
                                }}
                              >
                                <IconChevronDown size={16} className={`transition ${expanded[s.id] ? "rotate-180" : ""}`} />
                              </button>
                            </>
                          )}
                          {isAdmin(me) && (
                            <button
                              type="button"
                              title="Excluir sprint"
                              aria-label={`Excluir ${s.name}`}
                              className="rounded-lg p-1.5 text-slate-500 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/10 hover:text-rose-300 focus-visible:opacity-100 max-sm:opacity-100"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDeleting(s);
                              }}
                            >
                              <IconTrash size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="line-clamp-2 min-h-10 text-sm text-slate-300">
                        {s.goal ? `🎯 ${s.goal}` : <span className="text-slate-500">Sem meta definida ainda</span>}
                      </p>
                      {st && (
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-slate-400">Pontos</span>
                              <span className="font-semibold text-white">
                                {st.points}
                                {s.target_points ? ` / ${s.target_points}` : ""}
                              </span>
                            </div>
                            <Bar value={st.points} max={s.target_points ?? 0} />
                          </div>
                          <div className="flex justify-between text-xs text-slate-400">
                            <span>
                              🃏 {st.estimated}/{st.total} cards
                            </span>
                            {st.objTotal > 0 && (
                              <span>
                                ✅ {st.objDone}/{st.objTotal} objetivos
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {s.planning_done_at && expanded[s.id] && (
                        <button
                          type="button"
                          className="animate-fade btn w-full border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            closeSprint(s);
                          }}
                        >
                          📦 Encerrar sprint
                        </button>
                      )}
                      <span className="mt-auto text-sm font-semibold text-levty-400 group-hover:text-levty-300">Entrar na sala →</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <aside>
            <h2 className="label mb-3">Time</h2>
            <div className="panel divide-y divide-navy-800">
              {[me, ...others].map((m) => {
                const p = online[m.id];
                const where = !m.user_id
                  ? "Ainda não criou conta"
                  : p
                    ? p.sprintName
                      ? `Na sala ${p.sprintName}`
                      : "Online"
                    : "Offline";
                return (
                  <div key={m.id} className="flex items-center gap-3 p-3">
                    <Avatar member={m} size={36} online={!!p} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-white">
                        {displayName(m)} {m.id === me.id && <span className="text-xs font-normal text-slate-500">(você)</span>}
                      </p>
                      <p className="truncate text-xs text-slate-400">{where}</p>
                    </div>
                    {p?.sprintId && m.id !== me.id && (
                      <Link href={`/sprint/${p.sprintId}`} className="btn-ghost px-2 py-1 text-xs">
                        Ir junto
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
            <Link href="/historico" className="btn-outline mt-4 w-full">
              Ver histórico de sprints
            </Link>
            <ThrowRanking />
          </aside>
        </div>
      </main>
      <ScrollToHistory disabled={creating || !!deleting || !!editing} />
      <footer className="flex items-center justify-center gap-2 pb-8 text-xs text-slate-600">
        Feito para o time <span className="font-bold tracking-wide text-slate-400">TUPINAMBÁ</span> 🏹
      </footer>
      {creating && <SprintFormModal open onClose={() => setCreating(false)} suggestedName={nextSprintName(allNames)} />}
      {editing && <SprintFormModal open sprint={editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteSprintModal sprint={deleting} onClose={() => setDeleting(null)} onDeleted={load} />}
    </div>
  );
}
