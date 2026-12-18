"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cardPoints, getDeck } from "@/lib/decks";
import { isAdmin, type Sprint } from "@/lib/types";
import { useAuth } from "../providers/AuthProvider";
import { useTeam, useTeamEvent } from "../providers/TeamProvider";
import { DeleteSprintModal } from "../DeleteSprintModal";
import { nextSprintName, SprintFormModal } from "../SprintFormModal";
import { IconLink, IconSidebar, IconTarget, IconUserPlus, Logo } from "../ui/Icons";
import { ThemePull } from "../ThemePull";
import { UserMenu } from "../UserMenu";
import { DeckBar } from "./Deck";
import { confetti, throwEmoji } from "./fx";
import { InviteModal } from "./InviteModal";
import { Results, summarize } from "./Results";
import { Sidebar, type SidebarTab } from "./Sidebar";
import { SprintSwitcher } from "./SprintSwitcher";
import { Table, type PlanningEnding } from "./Table";
import { TimerButton } from "./TimerButton";
import { LiveTypingBanner } from "./typing";
import { useRoom } from "./useRoom";

export function Room({ sprintId }: { sprintId: string }) {
  const { me, members, memberById } = useAuth();
  const { online, setLocation } = useTeam();
  const { data, notFound, story, roundVotes, countdown, actions } = useRoom(sprintId);
  const router = useRouter();

  const [sidebar, setSidebar] = useState<SidebarTab | null>(() =>
    typeof window !== "undefined" && window.innerWidth >= 1280 ? "cards" : null,
  );
  const [invite, setInvite] = useState(false);
  const [editSprint, setEditSprint] = useState(false);
  const [deleteSprint, setDeleteSprint] = useState(false);
  const [newSprintFrom, setNewSprintFrom] = useState<Sprint[] | null>(null);
  const [saving, setSaving] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);

  // Presença: avisa o time que estou nesta sala
  const sprintName = data?.sprint.name ?? null;
  useEffect(() => {
    setLocation(sprintId, sprintName);
  }, [sprintId, sprintName, setLocation]);
  useEffect(() => () => setLocation(null, null), [setLocation]);

  // Emojis arremessados (a contagem 3-2-1 fica no useRoom, junto com o revelar)
  useTeamEvent((e) => {
    if (e.type === "emoji" && e.sprintId === sprintId) throwEmoji(e.emoji, e.from, e.to);
  });

  // Confete quando todo mundo vota igual
  const revealKey = story?.revealed && countdown === null ? `${story.id}:${story.round}` : null;
  const lastReveal = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!data) return;
    const first = lastReveal.current === undefined;
    if (revealKey && revealKey !== lastReveal.current && !first && summarize(roundVotes).consensus) {
      confetti(tableRef.current);
    }
    lastReveal.current = revealKey;
  }, [revealKey, data, roundVotes]);

  // Todos os cards votados e sem meta → hora de definir a meta (abre a aba Meta em destaque)
  const needsGoal =
    !!data && data.stories.length > 0 && !data.sprint.goal && data.stories.every((s) => s.status === "estimated");
  const [prevNeedsGoal, setPrevNeedsGoal] = useState(false);
  if (needsGoal !== prevNeedsGoal) {
    setPrevNeedsGoal(needsGoal);
    if (needsGoal) setSidebar("meta");
  }

  // Fim do planejamento: tudo votado + meta → "Concluir votação"; depois de concluir, todos voltam pro lobby
  const allEstimated = !!data && data.stories.length > 0 && data.stories.every((s) => s.status === "estimated");
  const planningDone = !!data?.sprint.planning_done_at;
  const readyToConclude = allEstimated && !!data?.sprint.goal && !planningDone && data?.sprint.status === "active";
  const wasDone = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    if (!data) return;
    const before = wasDone.current;
    wasDone.current = planningDone;
    if (before === false && planningDone) {
      confetti(tableRef.current);
      const t = setTimeout(() => router.push("/"), 1800);
      return () => clearTimeout(t);
    }
  }, [planningDone, data, router]);

  const conclude = async () => {
    const error = await actions.updateSprint({
      planning_done_at: new Date().toISOString(),
      current_story_id: null,
      timer_ends_at: null,
    });
    if (error) alert("Não deu para concluir. Falta rodar o SQL supabase/migrations/005_concluir_votacao.sql no Supabase.");
  };
  const reopen = () => actions.updateSprint({ planning_done_at: null });

  const players = useMemo(() => {
    const ids = new Set<string>([me.id]);
    Object.values(online).forEach((p) => p.sprintId === sprintId && ids.add(p.memberId));
    roundVotes.forEach((v) => ids.add(v.member_id));
    return [me, ...members.filter((m) => m.id !== me.id && ids.has(m.id))];
  }, [online, sprintId, roundVotes, me, members]);

  if (notFound) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
        <Logo size={56} />
        <p className="text-slate-300">Essa sprint não existe (ou foi apagada).</p>
        <Link href="/" className="btn-primary">
          Voltar ao início
        </Link>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="animate-pulse">
          <Logo size={56} />
        </div>
      </div>
    );
  }

  const { sprint, stories, objectives } = data;
  const deck = getDeck(sprint.deck);
  const myVote = roundVotes.find((v) => v.member_id === me.id)?.value ?? null;
  const showResults = !!story?.revealed && countdown === null && roundVotes.length > 0;
  const toggle = (t: SidebarTab) => setSidebar((s) => (s === t ? null : t));

  return (
    <div className="flex h-dvh overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-4">
          <SprintSwitcher sprint={sprint} onEdit={() => setEditSprint(true)} onNew={(all) => setNewSprintFrom(all)} />
          <div className="flex shrink-0 items-center gap-1 self-stretch sm:gap-2">
            <ThemePull className="-my-3 sm:-my-4" />
            <TimerButton endsAt={sprint.timer_ends_at} onSet={(iso) => actions.updateSprint({ timer_ends_at: iso })} />
            <button
              className={`icon-btn relative ${sidebar === "meta" ? "bg-navy-800 text-white" : needsGoal ? "text-levty-300" : ""}`}
              onClick={() => toggle("meta")}
              title="Meta da sprint"
            >
              <IconTarget size={22} />
              {needsGoal && sidebar !== "meta" && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 animate-ping rounded-full bg-levty-300" />
              )}
            </button>
            <UserMenu />
            <button className="btn-primary hidden px-5 py-2.5 md:inline-flex" onClick={() => setInvite(true)}>
              <IconUserPlus size={20} /> Convidar
            </button>
            <button className="icon-btn md:hidden" onClick={() => setInvite(true)} title="Convidar">
              <IconUserPlus size={22} />
            </button>
            <button
              className={`icon-btn border ${sidebar === "cards" ? "border-levty-400 text-white" : "border-navy-600"}`}
              onClick={() => toggle("cards")}
              title="Cards da sprint"
            >
              <IconSidebar size={22} />
            </button>
          </div>
        </header>

        {sprint.status === "closed" && (
          <div className="mx-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-sm text-amber-200 sm:mx-8">
            Esta sprint está encerrada. Você ainda pode consultar e votar, ou reabrir na aba Meta.
          </div>
        )}

        <main className="flex flex-1 flex-col items-center justify-between gap-6 overflow-y-auto px-2 pt-2 pb-4">
          <div className="flex flex-col items-center gap-2 text-center">
            {sprint.goal && (
              <button
                onClick={() => setSidebar("meta")}
                className="max-w-[90vw] truncate rounded-full border border-navy-700 bg-navy-900/60 px-4 py-1 text-xs text-slate-300 transition hover:border-levty-500 sm:max-w-xl"
                title={sprint.goal}
              >
                🎯 {sprint.goal}
              </button>
            )}
            {story && (
              <div className="animate-fade flex max-w-[92vw] items-center gap-2 sm:max-w-2xl">
                <span className="shrink-0 rounded-md bg-levty-400/15 px-2 py-0.5 text-[11px] font-bold tracking-wide text-levty-300 uppercase">
                  {story.round > 1 ? `Rodada ${story.round}` : "Votando"}
                </span>
                <h1 className="truncate text-lg font-semibold text-white sm:text-xl" title={story.title}>
                  {story.title}
                </h1>
                {story.link && (
                  <a href={story.link} target="_blank" rel="noreferrer" className="shrink-0 text-levty-400 hover:text-levty-300">
                    <IconLink size={18} />
                  </a>
                )}
              </div>
            )}
            <LiveTypingBanner sprintId={sprintId} memberById={memberById} />
          </div>

          <div ref={tableRef}>
            <Table
              players={players}
              meId={me.id}
              sprintId={sprintId}
              story={story}
              votes={roundVotes}
              deck={deck}
              countdown={countdown}
              actions={actions}
              hasStories={stories.length > 0}
              needsGoal={needsGoal}
              onDefineGoal={() => setSidebar("meta")}
              ending={
                readyToConclude || (planningDone && allEstimated)
                  ? ({
                      done: planningDone,
                      points: stories.reduce((n, x) => n + (cardPoints(x.final_estimate) ?? 0), 0),
                      cards: stories.length,
                      onConclude: conclude,
                      onReopen: reopen,
                    } satisfies PlanningEnding)
                  : null
              }
              onInvite={() => setInvite(true)}
            />
          </div>

          <div className="flex min-h-[150px] w-full items-end justify-center">
            {showResults ? (
              <Results
                key={`${story!.id}-${story!.round}`}
                votes={roundVotes}
                deck={deck}
                members={members}
                saving={saving}
                onSave={async (v) => {
                  setSaving(true);
                  await actions.saveEstimate(v);
                  setSaving(false);
                }}
              />
            ) : (
              <DeckBar
                deck={deck}
                theme={me.card_theme}
                selected={myVote}
                disabled={!story || story.revealed || countdown !== null}
                finished={needsGoal || readyToConclude || planningDone}
                onPick={actions.vote}
              />
            )}
          </div>
        </main>
      </div>

      {sidebar && (
        <Sidebar
          tab={sidebar}
          setTab={setSidebar}
          onClose={() => setSidebar(null)}
          sprint={sprint}
          stories={stories}
          objectives={objectives}
          deck={deck}
          actions={actions}
          highlightGoal={needsGoal}
          onConclude={readyToConclude ? conclude : undefined}
          onEditSprint={() => setEditSprint(true)}
          onDeleteSprint={isAdmin(me) ? () => setDeleteSprint(true) : undefined}
        />
      )}

      {invite && <InviteModal open onClose={() => setInvite(false)} sprintId={sprintId} sprintName={sprint.name} />}
      {editSprint && <SprintFormModal open onClose={() => setEditSprint(false)} sprint={sprint} />}
      {deleteSprint && (
        <DeleteSprintModal sprint={sprint} onClose={() => setDeleteSprint(false)} onDeleted={() => router.push("/")} />
      )}
      {newSprintFrom && (
        <SprintFormModal open onClose={() => setNewSprintFrom(null)} suggestedName={nextSprintName(newSprintFrom)} />
      )}
    </div>
  );
}
