"use client";

import { useMemo, useState } from "react";
import { cardPoints, findCard, type Deck } from "@/lib/decks";
import type { Member, Vote } from "@/lib/types";
import { Avatar } from "../ui/Avatar";
import { EmojiText } from "../ui/Emoji";
import { PlayingCard } from "../ui/PlayingCard";

export function summarize(votes: Vote[]) {
  const map = new Map<string, string[]>();
  for (const v of votes) map.set(v.value, [...(map.get(v.value) ?? []), v.member_id]);
  const groups = [...map.entries()]
    .map(([value, members]) => ({ value, members, points: cardPoints(value) }))
    .sort((a, b) => b.members.length - a.members.length || (a.points ?? 999) - (b.points ?? 999));
  const nums = votes.map((v) => cardPoints(v.value)).filter((n): n is number => n != null);
  const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  const top = groups[0]?.members.length ?? 0;
  const agreement = votes.length ? Math.round((top / votes.length) * 100) : 0;
  const consensus = votes.length >= 2 && groups.length === 1;
  // sugestão: mais votado (numérico); empate → o maior
  const numericGroups = groups.filter((g) => g.points != null);
  const maxCount = numericGroups[0]?.members.length ?? 0;
  const suggested =
    numericGroups
      .filter((g) => g.members.length === maxCount)
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))[0]?.value ?? null;
  return { groups, avg, agreement, consensus, suggested };
}

export function Results({
  votes,
  deck,
  members,
  saving,
  onSave,
}: {
  votes: Vote[];
  deck: Deck;
  members: Member[];
  saving: boolean;
  onSave: (value: string) => void;
}) {
  const s = useMemo(() => summarize(votes), [votes]);
  const [choice, setChoice] = useState<string | null>(s.suggested);
  const max = Math.max(1, ...s.groups.map((g) => g.members.length));
  const options = deck.cards.filter((c) => c.points != null);
  const byId = (id: string) => members.find((m) => m.id === id);

  return (
    <div className="animate-pop flex w-full max-w-5xl flex-col items-center gap-6 px-4 lg:flex-row lg:items-end lg:justify-center">
      <div className="flex items-end gap-5 overflow-x-auto pb-1">
        {s.groups.map((g) => (
          <div key={g.value} className="flex flex-col items-center gap-2">
            <div className="flex h-16 w-2 items-end overflow-hidden rounded-full bg-navy-800">
              <div className="w-full rounded-full bg-levty-400 transition-all" style={{ height: `${(g.members.length / max) * 100}%` }} />
            </div>
            <PlayingCard card={findCard(deck, g.value)} theme="levty" size="sm" />
            <div className="flex -space-x-2">
              {g.members.map((id) => {
                const m = byId(id);
                return m ? <Avatar key={id} member={m} size={22} /> : null;
              })}
            </div>
            <span className="text-xs text-slate-400">
              {g.members.length} voto{g.members.length > 1 ? "s" : ""}
            </span>
          </div>
        ))}
      </div>

      <div className="flex gap-6 rounded-2xl border border-navy-700 bg-navy-900 px-5 py-3 text-center">
        <div>
          <p className="text-xs text-slate-400 uppercase">Média</p>
          <p className="text-2xl font-black text-white">{s.avg == null ? "—" : s.avg.toFixed(1).replace(".0", "")}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400 uppercase">Acordo</p>
          <p className={`text-2xl font-black ${s.consensus ? "text-emerald-400" : "text-white"}`}>
            {s.consensus ? "🎯" : `${s.agreement}%`}
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 lg:items-start">
        <p className="text-xs font-semibold text-slate-400 uppercase">Estimativa final</p>
        <div className="flex max-w-[92vw] flex-wrap justify-center gap-1.5 lg:max-w-sm lg:justify-start">
          {options.map((c) => (
            <button
              key={c.value}
              onClick={() => setChoice(c.value)}
              className={`min-w-9 rounded-lg border px-2 py-1 text-sm font-bold transition ${
                choice === c.value
                  ? "border-levty-400 bg-levty-400 text-navy-950"
                  : "border-navy-600 text-levty-200 hover:border-levty-500"
              }`}
              title={c.sub}
            >
              <EmojiText text={c.label} />
            </button>
          ))}
        </div>
        <button className="btn-primary mt-1 w-full" disabled={!choice || saving} onClick={() => choice && onSave(choice)}>
          {saving ? "Salvando…" : choice ? <EmojiText text={`Salvar ${findCard(deck, choice)?.label} e ir pro próximo`} /> : "Escolha a estimativa"}
        </button>
      </div>
    </div>
  );
}
