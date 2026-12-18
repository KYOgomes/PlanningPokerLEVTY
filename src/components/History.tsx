"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cardPoints, estimateLabel, findCard, getDeck } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import { displayName, type Member, type Objective, type Sprint, type Story, type Vote } from "@/lib/types";
import { useAuth } from "./providers/AuthProvider";
import { useTeam, useTeamEvent } from "./providers/TeamProvider";
import { SprintFormModal } from "./SprintFormModal";
import { TopBar } from "./TopBar";
import { EmojiText } from "./ui/Emoji";
import { IconCheck, IconChevronDown, IconDownload, IconEdit, IconSearch } from "./ui/Icons";

type Data = { sprints: Sprint[]; stories: Story[]; votes: Vote[]; objectives: Objective[] };

/** Votos da última rodada que teve votos (a que gerou a estimativa). */
function finalVotes(story: Story, votes: Vote[]) {
  const mine = votes.filter((v) => v.story_id === story.id && v.round <= story.round);
  const lastRound = mine.reduce((m, v) => Math.max(m, v.round), 0);
  return mine.filter((v) => v.round === lastRound);
}

function fmtDate(d: string | null) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

function pointsOf(stories: Story[]) {
  return stories.reduce((s, x) => s + (x.status === "estimated" ? cardPoints(x.final_estimate) ?? 0 : 0), 0);
}

function exportCsv(sprint: Sprint, stories: Story[], votes: Vote[], members: Member[]) {
  const deck = getDeck(sprint.deck);
  const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const header = ["Card", "Link", "Estimativa", "Pontos", "Rodadas", ...members.map((m) => displayName(m))];
  const rows = stories.map((s) => {
    const fv = finalVotes(s, votes);
    return [
      s.title,
      s.link,
      s.final_estimate ? findCard(deck, s.final_estimate)?.label : "",
      cardPoints(s.final_estimate),
      s.round,
      ...members.map((m) => {
        const v = fv.find((x) => x.member_id === m.id);
        return v ? findCard(deck, v.value)?.label : "";
      }),
    ];
  });
  const csv = [header, ...rows].map((r) => r.map(esc).join(";")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${sprint.name.replace(/[^\w-]+/g, "_")}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function fetchHistory(): Promise<Data> {
  const sb = getSupabase();
  const [s, st, v, o] = await Promise.all([
    sb.from("sprints").select("*").order("created_at", { ascending: false }),
    sb.from("stories").select("*").order("position"),
    sb.from("votes").select("*"),
    sb.from("sprint_objectives").select("*").order("position"),
  ]);
  return {
    sprints: (s.data as Sprint[]) ?? [],
    stories: (st.data as Story[]) ?? [],
    votes: (v.data as Vote[]) ?? [],
    objectives: (o.data as Objective[]) ?? [],
  };
}

export function History() {
  const { members } = useAuth();
  const { setLocation, send } = useTeam();
  const [data, setData] = useState<Data | null>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Sprint | null>(null);
  const [reviving, setReviving] = useState<string | null>(null);

  /** Encerrou sem querer? Volta a sprint para ativa (aparece no lobby de novo). */
  async function reactivate(sprint: Sprint) {
    setReviving(sprint.id);
    const { error } = await getSupabase().from("sprints").update({ status: "active", closed_at: null }).eq("id", sprint.id);
    setReviving(null);
    if (error) return alert(`Não deu para reativar: ${error.message}`);
    send({ type: "sync", sprintId: sprint.id });
  }

  useEffect(() => setLocation(null, null), [setLocation]);

  const load = useCallback(() => fetchHistory().then(setData), []);

  useEffect(() => {
    let alive = true;
    fetchHistory().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  useTeamEvent((e) => e.type === "sync" && load());

  const bySprint = useMemo(() => {
    const map = new Map<string, Story[]>();
    data?.stories.forEach((s) => map.set(s.sprint_id, [...(map.get(s.sprint_id) ?? []), s]));
    return map;
  }, [data]);

  const velocity = useMemo(() => {
    if (!data) return [];
    return data.sprints
      .slice(0, 10)
      .reverse()
      .map((s) => ({ sprint: s, points: pointsOf(bySprint.get(s.id) ?? []) }));
  }, [data, bySprint]);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!data || !q) return [];
    return data.stories.filter((s) => s.title.toLowerCase().includes(q));
  }, [data, q]);

  if (!data) {
    return (
      <div className="min-h-dvh">
        <TopBar />
        <div className="mx-auto max-w-6xl space-y-3 px-6 py-10">
          {[0, 1, 2].map((i) => (
            <div key={i} className="panel h-20 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const maxV = Math.max(1, ...velocity.map((v) => Math.max(v.points, v.sprint.target_points ?? 0)));
  const closed = data.sprints.filter((s) => s.status === "closed");
  const avgVelocity = closed.length
    ? Math.round(closed.reduce((sum, s) => sum + pointsOf(bySprint.get(s.id) ?? []), 0) / closed.length)
    : null;
  const sprintById = (id: string) => data.sprints.find((s) => s.id === id);

  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Histórico</h1>
            <p className="mt-1 text-slate-400">Todas as sprints, cards e votos do time.</p>
          </div>
          <div className="relative w-full sm:w-80">
            <IconSearch size={18} className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-10"
              placeholder="Buscar card pelo nome…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {q ? (
          <section className="panel overflow-hidden">
            <p className="border-b border-navy-800 px-4 py-3 text-sm text-slate-400">
              {matches.length} card{matches.length !== 1 ? "s" : ""} encontrado{matches.length !== 1 ? "s" : ""}
            </p>
            {matches.map((s) => {
              const sp = sprintById(s.sprint_id);
              return (
                <StoryRow key={s.id} story={s} sprint={sp} votes={data.votes} members={members} showSprint />
              );
            })}
          </section>
        ) : (
          <>
            <section className="mb-8 grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="panel grid grid-cols-2 gap-4 p-5 md:grid-cols-1">
                <div>
                  <p className="text-xs text-slate-400 uppercase">Sprints</p>
                  <p className="text-3xl font-black text-white">{data.sprints.length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase">Cards estimados</p>
                  <p className="text-3xl font-black text-white">{data.stories.filter((s) => s.status === "estimated").length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 uppercase">Velocidade média</p>
                  <p className="text-3xl font-black text-levty-300">{avgVelocity ?? "—"}</p>
                  <p className="text-[11px] text-slate-500">pts por sprint encerrada</p>
                </div>
              </div>
              <div className="panel p-5">
                <p className="mb-4 text-xs font-semibold text-slate-400 uppercase">Pontos por sprint (últimas 10)</p>
                {velocity.length === 0 ? (
                  <p className="text-sm text-slate-500">Sem dados ainda.</p>
                ) : (
                  <div className="flex h-40 items-end gap-3">
                    {velocity.map(({ sprint, points }) => (
                      <div key={sprint.id} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                        <span className="text-xs font-bold text-white">{points}</span>
                        <div className="relative w-full max-w-12 flex-1">
                          {sprint.target_points ? (
                            <div
                              className="absolute inset-x-0 border-t-2 border-dashed border-slate-500"
                              style={{ bottom: `${(sprint.target_points / maxV) * 100}%` }}
                              title={`Meta: ${sprint.target_points}`}
                            />
                          ) : null}
                          <div
                            className={`absolute inset-x-0 bottom-0 rounded-t-md ${
                              sprint.target_points && points >= sprint.target_points ? "bg-emerald-400" : "bg-levty-400"
                            }`}
                            style={{ height: `${(points / maxV) * 100}%` }}
                          />
                        </div>
                        <span className="w-full truncate text-center text-[11px] text-slate-400" title={sprint.name}>
                          {sprint.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-3 text-[11px] text-slate-500">Linha tracejada = meta de pontos da sprint</p>
              </div>
            </section>

            <div className="space-y-3">
              {data.sprints.map((s, i) => {
                const stories = bySprint.get(s.id) ?? [];
                const objs = data.objectives.filter((o) => o.sprint_id === s.id);
                const isOpen = open[s.id] ?? i === 0;
                const pts = pointsOf(stories);
                return (
                  <section key={s.id} className="panel overflow-hidden">
                    <button
                      className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 p-4 text-left transition hover:bg-navy-850"
                      onClick={() => setOpen((o) => ({ ...o, [s.id]: !isOpen }))}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h2 className="truncate text-lg font-bold text-white">{s.name}</h2>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              s.status === "active" ? "bg-emerald-400/15 text-emerald-300" : "bg-slate-700 text-slate-300"
                            }`}
                          >
                            {s.status === "active" ? "ativa" : "encerrada"}
                          </span>
                        </div>
                        <p className="truncate text-sm text-slate-400">
                          {s.start_date ? `${fmtDate(s.start_date)} → ${fmtDate(s.end_date)} · ` : ""}
                          {s.goal ? `🎯 ${s.goal}` : "Sem meta"}
                        </p>
                      </div>
                      <div className="flex gap-6 text-sm">
                        <span className="text-slate-400">
                          <b className="text-white">{pts}</b>
                          {s.target_points ? ` / ${s.target_points}` : ""} pts
                        </span>
                        <span className="text-slate-400">
                          <b className="text-white">{stories.length}</b> cards
                        </span>
                        {objs.length > 0 && (
                          <span className="text-slate-400">
                            <b className="text-white">
                              {objs.filter((o) => o.done).length}/{objs.length}
                            </b>{" "}
                            objetivos
                          </span>
                        )}
                      </div>
                      <IconChevronDown className={`text-slate-500 transition ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="animate-fade border-t border-navy-800">
                        {s.status === "closed" && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 bg-navy-850/60 px-4 py-2.5">
                            <p className="text-sm text-slate-400">Encerrou sem querer? Dá para reativar.</p>
                            <div className="flex gap-2">
                              <button className="btn-ghost px-3 py-1.5" onClick={() => setEditing(s)}>
                                <IconEdit size={15} /> Editar
                              </button>
                              <button className="btn-primary px-3 py-1.5" disabled={reviving === s.id} onClick={() => reactivate(s)}>
                                {reviving === s.id ? "Reativando…" : "↺ Reativar sprint"}
                              </button>
                            </div>
                          </div>
                        )}
                        {objs.length > 0 && (
                          <div className="flex flex-wrap gap-2 border-b border-navy-800 px-4 py-3">
                            {objs.map((o) => (
                              <span
                                key={o.id}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ${
                                  o.done ? "bg-emerald-400/10 text-emerald-300" : "bg-navy-800 text-slate-300"
                                }`}
                              >
                                {o.done ? <IconCheck size={13} strokeWidth={3} /> : "○"} {o.title}
                              </span>
                            ))}
                          </div>
                        )}
                        {stories.length === 0 ? (
                          <p className="px-4 py-6 text-center text-sm text-slate-500">Nenhum card nesta sprint.</p>
                        ) : (
                          stories.map((st) => <StoryRow key={st.id} story={st} sprint={s} votes={data.votes} members={members} />)
                        )}
                        <div className="flex justify-end gap-2 border-t border-navy-800 p-3">
                          <button className="btn-ghost" onClick={() => exportCsv(s, stories, data.votes, members)}>
                            <IconDownload size={16} /> Exportar CSV
                          </button>
                          <button className="btn-ghost" onClick={() => setEditing(s)}>
                            <IconEdit size={16} /> Editar sprint
                          </button>
                          <Link href={`/sprint/${s.id}`} className="btn-outline">
                            Abrir sala
                          </Link>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
              {data.sprints.length === 0 && <p className="py-10 text-center text-slate-500">Nenhuma sprint ainda.</p>}
            </div>
          </>
        )}
      </main>
      {editing && <SprintFormModal open sprint={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StoryRow({
  story,
  sprint,
  votes,
  members,
  showSprint,
}: {
  story: Story;
  sprint: Sprint | undefined;
  votes: Vote[];
  members: Member[];
  showSprint?: boolean;
}) {
  const deck = getDeck(sprint?.deck);
  const fv = finalVotes(story, votes);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-navy-800/70 px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium break-words text-white">
          {story.link ? (
            <a href={story.link} target="_blank" rel="noreferrer" className="hover:text-levty-300 hover:underline">
              {story.title}
            </a>
          ) : (
            story.title
          )}
        </p>
        <p className="text-xs text-slate-500">
          {showSprint && sprint ? `${sprint.name} · ` : ""}
          {story.round > 1 ? `${story.round} rodadas` : "1 rodada"}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {members.map((m) => {
          const v = fv.find((x) => x.member_id === m.id);
          return (
            <span
              key={m.id}
              className="inline-flex items-center gap-1 rounded-md bg-navy-800 px-2 py-1 text-xs text-slate-300"
              title={m.full_name}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
              {displayName(m)}: <b className="text-white">{v ? <EmojiText text={findCard(deck, v.value)?.label} /> : "–"}</b>
            </span>
          );
        })}
      </div>
      <span
        className={`min-w-16 rounded-lg px-2.5 py-1 text-center text-sm font-bold ${
          story.status === "estimated" ? "bg-levty-400/15 text-levty-300" : "bg-navy-800 text-slate-500"
        }`}
      >
        {story.status === "estimated" ? <EmojiText text={estimateLabel(deck, story.final_estimate)} /> : "pendente"}
      </span>
    </div>
  );
}
