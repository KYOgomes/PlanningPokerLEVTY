"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { findCard, type Deck } from "@/lib/decks";
import { getSupabase } from "@/lib/supabase";
import { THROWABLES } from "@/lib/themes";
import { Emoji } from "../ui/Emoji";
import { displayName, type Member, type Story, type Vote } from "@/lib/types";
import { useTeam } from "../providers/TeamProvider";
import { LevtyWordmark } from "../ui/Brand";
import { PlayingCard } from "../ui/PlayingCard";
import { useTypingSender } from "./typing";
import type { RoomActions } from "./useRoom";

type Side = "top" | "bottom" | "left" | "right";

/** Distribui os jogadores ao redor da mesa (eu sempre embaixo). */
function arrange(players: Member[]): Record<Side, Member[]> {
  const out: Record<Side, Member[]> = { top: [], bottom: [], left: [], right: [] };
  const n = players.length;
  const order: Side[] =
    n <= 2 ? ["bottom", "top"] : n === 3 ? ["bottom", "top", "top"] : n === 4 ? ["bottom", "top", "left", "right"] : [];
  players.forEach((p, i) => {
    const side = order[i] ?? (["bottom", "top", "left", "right"] as Side[])[i % 4];
    out[side].push(p);
  });
  return out;
}

function Seat({
  member,
  vote,
  revealed,
  deck,
  isMe,
  index,
  sprintId,
  meId,
  side,
}: {
  member: Member;
  vote: Vote | undefined;
  revealed: boolean;
  deck: Deck;
  isMe: boolean;
  index: number;
  sprintId: string;
  meId: string;
  side: Side;
}) {
  const { send } = useTeam();
  const [picker, setPicker] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const card = vote ? findCard(deck, vote.value) : null;
  const pickerBelow = side === "top";

  // Abre ao passar o mouse e só fecha um tempinho depois de sair (dá tempo de chegar nos emojis)
  const openPicker = () => {
    clearTimeout(closeTimer.current);
    setPicker(true);
  };
  const closeSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setPicker(false), 350);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  return (
    <div
      className="relative flex flex-col items-center gap-2"
      onMouseEnter={isMe ? undefined : openPicker}
      onMouseLeave={isMe ? undefined : closeSoon}
    >
      {!isMe && (
        <div
          className={`absolute left-1/2 z-20 -translate-x-1/2 transition duration-200 ${
            pickerBelow ? "top-full pt-2" : "bottom-full pb-2"
          } ${picker ? "visible opacity-100" : "invisible opacity-0"}`}
        >
          <div className="flex gap-0.5 rounded-full border border-navy-600 bg-navy-850/95 p-1 shadow-xl">
          {THROWABLES.map((e) => (
            <button
              key={e}
              className="flex h-8 w-8 items-center justify-center rounded-full text-lg transition hover:scale-125 hover:bg-navy-700"
              title={`Jogar ${e} em ${displayName(member)}`}
              onClick={() => {
                send({ type: "emoji", sprintId, from: meId, to: member.id, emoji: e });
                // guarda para o ranking de arremessos (o .then é o que dispara a requisição)
                getSupabase()
                  .from("emoji_throws")
                  .insert({ sprint_id: sprintId, from_id: meId, to_id: member.id, emoji: e })
                  .then(() => {});
              }}
            >
              <Emoji char={e} size="22px" />
            </button>
          ))}
          </div>
        </div>
      )}
      <div data-seat={member.id} onClick={() => !isMe && (picker ? setPicker(false) : openPicker())} className={isMe ? "" : "cursor-pointer"}>
        {vote ? (
          <div className={revealed ? "" : "animate-pop"}>
            <PlayingCard card={card} theme={member.card_theme} size="sm" faceUp={revealed} delay={index * 90} />
          </div>
        ) : (
          <div className={`seat-empty ${revealed ? "opacity-40" : ""}`} />
        )}
      </div>
      <div className="flex max-w-24 items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: member.color }} />
        <span className={`truncate text-sm font-semibold ${isMe ? "text-levty-300" : "text-white"}`}>{displayName(member)}</span>
      </div>
    </div>
  );
}

export function Table({
  players,
  meId,
  sprintId,
  story,
  votes,
  deck,
  countdown,
  actions,
  hasStories,
  needsGoal,
  onDefineGoal,
  ending = null,
  onInvite,
}: {
  players: Member[];
  meId: string;
  sprintId: string;
  story: Story | null;
  votes: Vote[];
  deck: Deck;
  countdown: number | null;
  actions: RoomActions;
  hasStories: boolean;
  /** Todos os cards estimados e a sprint ainda sem meta */
  needsGoal: boolean;
  onDefineGoal: () => void;
  /** Fim do planejamento: pronto para concluir, ou já concluído */
  ending?: PlanningEnding | null;
  onInvite: () => void;
}) {
  const sides = arrange(players);
  const revealed = !!story?.revealed && countdown === null;
  const voteOf = (id: string) => votes.find((v) => v.member_id === id);
  const seats = (side: Side, vertical = false) => (
    <div className={`flex ${vertical ? "flex-col" : ""} items-center justify-center gap-6 sm:gap-10`}>
      {sides[side].map((m) => (
        <Seat
          key={m.id}
          member={m}
          vote={voteOf(m.id)}
          revealed={revealed}
          deck={deck}
          isMe={m.id === meId}
          index={players.indexOf(m)}
          sprintId={sprintId}
          meId={meId}
          side={side}
        />
      ))}
    </div>
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {players.length === 1 && (
        <div className="text-center">
          <p className="text-slate-300">Sozinho por aqui? 😴</p>
          <button className="font-semibold text-levty-400 hover:text-levty-300" onClick={onInvite}>
            Chamar o time
          </button>
        </div>
      )}
      {seats("top")}
      <div className="flex items-center gap-6 sm:gap-10">
        {seats("left", true)}
        <div className="relative flex h-44 w-[min(560px,64vw)] items-center justify-center rounded-[2rem] bg-navy-700 px-6 shadow-[inset_0_2px_0_rgb(255_255_255/.04),0_20px_60px_-20px_rgb(0_0_0/.6)] sm:h-52">
          <LevtyWordmark
            height={13}
            className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-white/[.14]"
          />
          <TableCenter
            sprintId={sprintId}
            story={story}
            votes={votes}
            waiting={players.filter((p) => !votes.some((v) => v.member_id === p.id))}
            countdown={countdown}
            actions={actions}
            hasStories={hasStories}
            needsGoal={needsGoal}
            onDefineGoal={onDefineGoal}
            ending={ending}
          />
        </div>
        {seats("right", true)}
      </div>
      {seats("bottom")}
    </div>
  );
}

export type PlanningEnding = {
  /** true = "Concluir votação" já foi clicado */
  done: boolean;
  points: number;
  cards: number;
  onConclude: () => void;
  onReopen: () => void;
};

function TableCenter({
  sprintId,
  story,
  votes,
  waiting,
  countdown,
  actions,
  hasStories,
  needsGoal,
  onDefineGoal,
  ending,
}: {
  sprintId: string;
  story: Story | null;
  votes: Vote[];
  /** Quem está na sala e ainda não escolheu carta nesta rodada */
  waiting: Member[];
  countdown: number | null;
  actions: RoomActions;
  hasStories: boolean;
  needsGoal: boolean;
  onDefineGoal: () => void;
  ending: PlanningEnding | null;
}) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  // rodada em que alguém clicou em "Revelar" com gente faltando votar
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const onType = useTypingSender(sprintId);

  if (countdown !== null) {
    return (
      <span key={countdown} className="animate-pop text-6xl font-black text-levty-300 drop-shadow-[0_0_20px_rgb(127_176_255/.5)]">
        {countdown}
      </span>
    );
  }

  if (!story) {
    const submit = async (e: FormEvent) => {
      e.preventDefault();
      if (!title.trim()) return;
      setBusy(true);
      onType("");
      await actions.addStories([title.trim()], true);
      setTitle("");
      setBusy(false);
    };
    if (needsGoal && !adding) {
      return (
        <div className="relative -mt-3 flex flex-col items-center gap-2.5 text-center">
          <div>
            <p className="text-xl font-bold text-white">Votação finalizada! 🎉</p>
            <p className="text-sm text-levty-200">Hora de definir a meta da sprint</p>
          </div>
          <button className="btn-primary px-6 py-2.5 shadow-lg shadow-levty-500/20" onClick={onDefineGoal}>
            🎯 Definir a meta
          </button>
          <button className="text-xs text-slate-400 hover:text-white" onClick={() => setAdding(true)}>
            ou adicionar mais um card
          </button>
        </div>
      );
    }
    if (ending && !adding) {
      const summary = `${ending.points} ponto${ending.points === 1 ? "" : "s"} em ${ending.cards} card${ending.cards === 1 ? "" : "s"}`;
      return ending.done ? (
        <div className="animate-fade relative -mt-3 flex flex-col items-center gap-2.5 text-center">
          <div>
            <p className="text-xl font-bold text-white">Planejamento concluído ✅</p>
            <p className="text-sm text-levty-200">{summary}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/" className="btn-primary px-5">
              Voltar ao lobby
            </Link>
            <button className="btn-ghost" onClick={ending.onReopen}>
              Reabrir votação
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-fade relative -mt-3 flex flex-col items-center gap-2.5 text-center">
          <div>
            <p className="text-xl font-bold text-white">Tudo votado e meta definida 🎯</p>
            <p className="text-sm text-levty-200">{summary}</p>
          </div>
          <button className="btn-primary px-6 py-2.5 shadow-lg shadow-levty-500/20" onClick={ending.onConclude}>
            ✅ Concluir votação
          </button>
          <button className="text-xs text-slate-400 hover:text-white" onClick={() => setAdding(true)}>
            ou adicionar mais um card
          </button>
        </div>
      );
    }
    return (
      <form onSubmit={submit} className="relative flex w-full max-w-sm flex-col items-center gap-3">
        <p className="text-center font-semibold text-white">
          {hasStories ? "Todos os cards foram estimados! 🎉" : "Qual card vamos estimar?"}
        </p>
        <div className="flex w-full gap-2">
          <input
            className="input"
            placeholder="Ex.: LEV-123 Login com Google"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              onType(e.target.value);
            }}
          />
          <button className="btn-primary shrink-0" disabled={busy || !title.trim()}>
            Votar
          </button>
        </div>
      </form>
    );
  }

  if (story.revealed) {
    return (
      <button className="btn-outline px-6 py-3 text-base" onClick={() => actions.newRound()}>
        Votar de novo
      </button>
    );
  }

  if (!votes.length) return <p className="text-lg font-semibold text-white">Escolham suas cartas!</p>;

  const roundKey = `${story.id}:${story.round}`;
  if (waiting.length && confirmFor === roundKey) {
    return (
      <div className="animate-fade relative flex flex-col items-center gap-3 text-center">
        <p className="text-lg font-semibold text-white">
          ⏳ {joinNames(waiting.map((m) => displayName(m)))} {waiting.length > 1 ? "ainda não votaram" : "ainda não votou"}
        </p>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setConfirmFor(null)}>
            Esperar
          </button>
          <button
            className="btn-outline"
            onClick={() => {
              setConfirmFor(null);
              actions.reveal();
            }}
          >
            Revelar mesmo assim
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      className="btn-primary px-8 py-3 text-base shadow-lg shadow-levty-500/20"
      onClick={() => (waiting.length ? setConfirmFor(roundKey) : actions.reveal())}
    >
      Revelar cartas
    </button>
  );
}

/** "Vitor", "Vitor e Gabi", "Vitor, Gabi e Danilo" */
function joinNames(names: string[]) {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0];
}
