"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { cardPoints, estimateLabel, type Deck } from "@/lib/decks";
import type { Objective, Sprint, Story } from "@/lib/types";
import { EmojiText } from "../ui/Emoji";
import { IconCheck, IconEdit, IconLink, IconPlay, IconPlus, IconTrash, IconX } from "../ui/Icons";
import { useTypingOthers, useTypingSender } from "./typing";
import { useAuth } from "../providers/AuthProvider";
import { Avatar } from "../ui/Avatar";
import { displayName } from "@/lib/types";
import type { RoomActions } from "./useRoom";

export type SidebarTab = "cards" | "meta";

export function sprintPoints(stories: Story[]) {
  return stories.reduce((sum, s) => sum + (s.status === "estimated" ? cardPoints(s.final_estimate) ?? 0 : 0), 0);
}

export function Sidebar({
  tab,
  setTab,
  onClose,
  sprint,
  stories,
  objectives,
  deck,
  actions,
  onEditSprint,
  onDeleteSprint,
  highlightGoal = false,
  onConclude,
}: {
  tab: SidebarTab;
  setTab: (t: SidebarTab) => void;
  onClose: () => void;
  sprint: Sprint;
  stories: Story[];
  objectives: Objective[];
  deck: Deck;
  actions: RoomActions;
  onEditSprint: () => void;
  onDeleteSprint?: () => void;
  /** Votação terminou e falta a meta: painel e aba Meta em destaque */
  highlightGoal?: boolean;
  /** Tudo votado e meta definida: mostra "Concluir votação" */
  onConclude?: () => void;
}) {
  return (
    <aside
      className={`animate-slide fixed inset-y-0 right-0 z-30 flex w-full max-w-[380px] flex-col border-l bg-navy-900 shadow-2xl shadow-black/50 transition-[border-color,box-shadow] duration-500 lg:static lg:z-auto ${
        highlightGoal
          ? "border-levty-400/70 lg:shadow-[-24px_0_60px_-20px_rgb(127_176_255/.35)]"
          : "border-navy-700 lg:shadow-none"
      }`}
    >
      <div className="flex items-center gap-1 border-b border-navy-700 p-2">
        {(
          [
            ["cards", `Cards (${stories.length})`],
            ["meta", "🎯 Meta da sprint"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`relative flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === id ? "bg-navy-700 text-white" : "text-slate-400 hover:text-white"
            } ${highlightGoal && id === "meta" ? "spin-border text-levty-200" : ""}`}
          >
            {label}
            {highlightGoal && id === "meta" && tab !== "meta" && (
              <span className="absolute top-1.5 right-2 h-2 w-2 animate-ping rounded-full bg-levty-300" />
            )}
          </button>
        ))}
        <button className="icon-btn h-9 w-9" onClick={onClose} aria-label="Fechar painel">
          <IconX size={18} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {tab === "cards" ? (
          <CardsTab sprint={sprint} stories={stories} deck={deck} actions={actions} />
        ) : (
          <MetaTab
            sprint={sprint}
            stories={stories}
            objectives={objectives}
            actions={actions}
            onEditSprint={onEditSprint}
            onDeleteSprint={onDeleteSprint}
            highlightGoal={highlightGoal}
            onConclude={onConclude}
          />
        )}
      </div>
    </aside>
  );
}

function CardsTab({ sprint, stories, deck, actions }: { sprint: Sprint; stories: Story[]; deck: Deck; actions: RoomActions }) {
  const [text, setText] = useState("");
  const onType = useTypingSender(sprint.id);
  const pending = stories.filter((s) => s.status === "pending");
  const done = stories.filter((s) => s.status === "estimated");
  const total = sprintPoints(stories);

  async function add(e?: FormEvent) {
    e?.preventDefault();
    const titles = text
      .split("\n")
      .map((t) => t.trim())
      .filter(Boolean);
    if (!titles.length) return;
    setText("");
    onType("");
    await actions.addStories(titles);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      add();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-navy-850 px-4 py-3">
        <div>
          <p className="text-xs text-slate-400 uppercase">Pontos estimados</p>
          <p className="text-2xl font-black text-white">
            {total}
            {sprint.target_points ? <span className="text-base font-semibold text-slate-500"> / {sprint.target_points}</span> : null}
          </p>
        </div>
        <div className="text-right text-xs text-slate-400">
          <p>
            <b className="text-white">{done.length}</b> estimados
          </p>
          <p>
            <b className="text-white">{pending.length}</b> pendentes
          </p>
        </div>
      </div>

      <form onSubmit={add} className="space-y-2">
        <textarea
          className="input min-h-[44px] resize-none"
          rows={text.includes("\n") ? 4 : 1}
          placeholder="Nome do card (ex.: LEV-123 Tela de login)"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onType(e.target.value);
          }}
          onKeyDown={onKey}
        />
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-500">Cole vários (um por linha) para criar de uma vez</span>
          <button className="btn-primary px-3 py-1.5" disabled={!text.trim()}>
            <IconPlus size={16} /> Adicionar
          </button>
        </div>
      </form>

      {pending.length > 0 && (
        <section className="space-y-2">
          <h3 className="label">Para estimar</h3>
          {pending.map((s) => (
            <StoryItem key={s.id} story={s} current={sprint.current_story_id === s.id} deck={deck} actions={actions} />
          ))}
        </section>
      )}
      {done.length > 0 && (
        <section className="space-y-2">
          <h3 className="label">Estimados</h3>
          {done.map((s) => (
            <StoryItem key={s.id} story={s} current={sprint.current_story_id === s.id} deck={deck} actions={actions} />
          ))}
        </section>
      )}
      {!stories.length && <p className="py-6 text-center text-sm text-slate-500">Nenhum card ainda. Adicione o primeiro acima ☝️</p>}
    </div>
  );
}

function StoryItem({ story, current, deck, actions }: { story: Story; current: boolean; deck: Deck; actions: RoomActions }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(story.title);
  const [link, setLink] = useState(story.link ?? "");

  if (editing) {
    return (
      <form
        className="space-y-2 rounded-xl border border-levty-500/50 bg-navy-850 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          actions.updateStory(story.id, { title: title.trim() || story.title, link: link.trim() || null });
          setEditing(false);
        }}
      >
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <input className="input" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link (Jira, Trello…) opcional" />
        <div className="flex justify-between">
          <button
            type="button"
            className="btn-danger px-2 py-1"
            onClick={() => confirm(`Apagar "${story.title}"?`) && actions.deleteStory(story.id)}
          >
            <IconTrash size={16} /> Apagar
          </button>
          <div className="flex gap-1">
            <button type="button" className="btn-ghost px-3 py-1" onClick={() => setEditing(false)}>
              Cancelar
            </button>
            <button className="btn-primary px-3 py-1">Salvar</button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`group flex items-center gap-3 rounded-xl border p-3 transition ${
        current ? "border-levty-400 bg-levty-400/10" : "border-navy-700 bg-navy-850 hover:border-navy-500"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-words text-white">{story.title}</p>
        <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
          {current && <span className="font-semibold text-levty-300">● Votando agora</span>}
          {story.round > 1 && <span>{story.round} rodadas</span>}
          {story.link && (
            <a href={story.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-levty-400 hover:underline">
              <IconLink size={12} /> link
            </a>
          )}
        </div>
      </div>
      {story.status === "estimated" && (
        <span className="rounded-lg bg-levty-400/15 px-2 py-1 text-sm font-bold whitespace-nowrap text-levty-300">
          <EmojiText text={estimateLabel(deck, story.final_estimate)} />
        </span>
      )}
      <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
        <button className="icon-btn h-8 w-8" title="Editar" onClick={() => setEditing(true)}>
          <IconEdit size={16} />
        </button>
        {!current && (
          <button
            className="icon-btn h-8 w-8"
            title={story.status === "estimated" ? "Votar de novo" : "Votar este card"}
            onClick={() => actions.selectStory(story)}
          >
            <IconPlay size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

function Progress({ label, value, max, suffix }: { label: string; value: number; max: number; suffix?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-semibold text-white">
          {value}
          {max > 0 && ` / ${max}`} {suffix}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-navy-800">
        <div
          className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-emerald-400" : "bg-levty-400"}`}
          style={{ width: `${max > 0 ? pct : 0}%` }}
        />
      </div>
    </div>
  );
}

function daysLeft(end: string | null) {
  if (!end) return null;
  const ms = new Date(`${end}T23:59:59`).getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y.slice(2)}`;
}

function MetaTab({
  sprint,
  stories,
  objectives,
  actions,
  onEditSprint,
  onDeleteSprint,
  highlightGoal = false,
  onConclude,
}: {
  sprint: Sprint;
  stories: Story[];
  objectives: Objective[];
  actions: RoomActions;
  onEditSprint: () => void;
  /** Só vem preenchido para o admin (quem pode excluir sprints) */
  onDeleteSprint?: () => void;
  highlightGoal?: boolean;
  onConclude?: () => void;
}) {
  const [goal, setGoal] = useState(sprint.goal ?? "");
  const [syncedGoal, setSyncedGoal] = useState(sprint.goal);
  const [newObj, setNewObj] = useState("");
  const { memberById } = useAuth();
  const sendGoalDraft = useTypingSender(sprint.id, "goal");
  const drafts = Object.entries(useTypingOthers(sprint.id, "goal"));
  const goalChanged = goal.trim() !== (sprint.goal ?? "");
  const confirmGoal = () => {
    sendGoalDraft("");
    actions.updateSprint({ goal: goal.trim() || null });
  };
  // se outra pessoa editar a meta, atualiza o campo
  if (sprint.goal !== syncedGoal) {
    setSyncedGoal(sprint.goal);
    setGoal(sprint.goal ?? "");
  }
  const points = sprintPoints(stories);
  const doneObj = objectives.filter((o) => o.done).length;
  const left = daysLeft(sprint.end_date);

  return (
    <div className="space-y-6">
      <section className={highlightGoal ? "spin-border animate-fade rounded-xl p-3" : ""}>
        {highlightGoal && (
          <div className="mb-3">
            <p className="font-bold text-white">✅ Votação finalizada!</p>
            <p className="text-sm text-levty-200">Hora de definir a meta: o que o time se compromete a entregar nessa sprint?</p>
          </div>
        )}
        <label className="label">🎯 Meta da sprint</label>
        <div className="relative">
          <textarea
            className="input min-h-[96px] resize-y"
            placeholder={drafts.length && !goal ? "" : "Qual é o objetivo principal dessa sprint?"}
            value={goal}
            onChange={(e) => {
              setGoal(e.target.value);
              sendGoalDraft(e.target.value === (sprint.goal ?? "") ? "" : e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && goalChanged) {
                e.preventDefault();
                confirmGoal();
              }
            }}
            autoFocus={!sprint.goal}
          />
          {/* rascunho de quem está escrevendo, apagado, dentro do campo vazio */}
          {!goal && drafts.length > 0 && (
            <p className="pointer-events-none absolute inset-0 overflow-hidden px-[13px] py-[9px] text-sm text-white/40 italic">
              {drafts[0][1]}
            </p>
          )}
        </div>
        {drafts.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {drafts.map(([id, text]) => {
              const m = memberById(id);
              return (
                <div key={id} className="animate-fade flex items-start gap-2 rounded-lg bg-navy-950/40 px-2.5 py-2 text-sm">
                  {m && <Avatar member={m} size={20} />}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <b className="text-slate-200">{displayName(m)}</b> está escrevendo a meta
                      <span className="typing-dots text-levty-300" aria-hidden>
                        <i />
                        <i />
                        <i />
                      </span>
                    </p>
                    <p className="break-words text-white/45 italic">“{text}”</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {goalChanged && (
          <div className="mt-2 flex gap-2">
            <button
              className="btn-ghost flex-1 py-2 text-sm"
              onClick={() => {
                setGoal(sprint.goal ?? "");
                sendGoalDraft("");
              }}
            >
              Descartar
            </button>
            <button className="btn-primary flex-[2] py-2 text-sm" onClick={confirmGoal}>
              ✓ Confirmar meta
            </button>
          </div>
        )}
        <div className="mt-3 flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-400" htmlFor="target-pts">
            Meta de pontos
          </label>
          <input
            id="target-pts"
            key={sprint.target_points ?? "none"}
            className="input w-20 px-2 py-1 text-sm"
            type="number"
            min={0}
            defaultValue={sprint.target_points ?? ""}
            placeholder="—"
            onBlur={(e) => {
              const v = e.target.value ? Number(e.target.value) : null;
              if (v !== sprint.target_points) actions.updateSprint({ target_points: v });
            }}
          />
          {points > 0 && sprint.target_points !== points && (
            <button
              className="text-xs font-semibold text-levty-400 hover:text-levty-300"
              onClick={() => actions.updateSprint({ target_points: points })}
            >
              usar {points} (estimado)
            </button>
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-xl bg-navy-850 p-4">
        <Progress label="Pontos estimados" value={points} max={sprint.target_points ?? 0} suffix="pts" />
        <Progress label="Objetivos concluídos" value={doneObj} max={objectives.length} />
        <div className="flex justify-between pt-1 text-xs text-slate-400">
          <span>
            {fmtDate(sprint.start_date)} → {fmtDate(sprint.end_date)}
          </span>
          {left != null && (
            <span className={left < 0 ? "text-rose-300" : left <= 2 ? "text-amber-300" : "text-white"}>
              {left < 0 ? "Encerrou" : left === 0 ? "Último dia!" : `${left} dia${left > 1 ? "s" : ""} restantes`}
            </span>
          )}
        </div>
      </section>

      <section>
        <label className="label">Objetivos</label>
        <div className="space-y-1.5">
          {objectives.map((o) => (
            <div key={o.id} className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-navy-850">
              <button
                onClick={() => actions.updateObjective(o.id, { done: !o.done })}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                  o.done ? "border-emerald-400 bg-emerald-400 text-navy-950" : "border-navy-500 hover:border-levty-400"
                }`}
                aria-label={o.done ? "Desmarcar" : "Concluir"}
              >
                {o.done && <IconCheck size={14} strokeWidth={3} />}
              </button>
              <span className={`flex-1 text-sm ${o.done ? "text-slate-500 line-through" : "text-white"}`}>{o.title}</span>
              <button
                className="text-slate-500 opacity-0 transition group-hover:opacity-100 hover:text-rose-300"
                onClick={() => actions.deleteObjective(o.id)}
                aria-label="Remover objetivo"
              >
                <IconTrash size={15} />
              </button>
            </div>
          ))}
        </div>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newObj.trim()) return;
            actions.addObjective(newObj.trim());
            setNewObj("");
          }}
        >
          <input className="input" placeholder="Novo objetivo" value={newObj} onChange={(e) => setNewObj(e.target.value)} />
          <button className="btn-outline shrink-0 px-3" disabled={!newObj.trim()}>
            <IconPlus size={16} />
          </button>
        </form>
      </section>

      <section className="space-y-2 border-t border-navy-700 pt-4">
        <button className="btn-outline w-full" onClick={onEditSprint}>
          <IconEdit size={16} /> Editar sprint (nome, período, baralho)
        </button>
        {onConclude && (
          <button className="btn-primary w-full shadow-lg shadow-levty-500/20" onClick={onConclude}>
            ✅ Concluir votação
          </button>
        )}
        {sprint.status === "active" ? (
          // encerrar só depois da data final (antes disso, o fim do planejamento é "Concluir votação")
          left == null || left < 0 ? (
            <button
              className="btn-ghost w-full text-slate-300"
              onClick={() =>
                confirm("Encerrar a sprint? Ela vai para o histórico (dá pra reabrir depois).") &&
                actions.updateSprint({ status: "closed", closed_at: new Date().toISOString(), current_story_id: null, timer_ends_at: null })
              }
            >
              Encerrar sprint
            </button>
          ) : (
            <p className="text-center text-xs text-slate-500">
              “Encerrar sprint” aparece depois da data final ({fmtDate(sprint.end_date)}).
            </p>
          )
        ) : (
          <button className="btn-ghost w-full" onClick={() => actions.updateSprint({ status: "active", closed_at: null })}>
            Reabrir sprint
          </button>
        )}
        {onDeleteSprint && sprint.status === "active" && (
          <button className="btn-danger w-full" onClick={onDeleteSprint}>
            <IconTrash size={16} /> Excluir sprint
          </button>
        )}
      </section>
    </div>
  );
}
