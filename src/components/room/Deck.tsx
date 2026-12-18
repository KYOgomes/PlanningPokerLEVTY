"use client";

import type { Deck } from "@/lib/decks";
import { PlayingCard } from "../ui/PlayingCard";

export function DeckBar({
  deck,
  theme,
  selected,
  disabled,
  finished = false,
  onPick,
}: {
  deck: Deck;
  theme: string;
  selected: string | null;
  disabled: boolean;
  /** Todos os cards já foram votados */
  finished?: boolean;
  onPick: (value: string) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-slate-400">
        {finished ? "Votação finalizada ✅" : disabled ? "Crie ou escolha um card para votar" : "Escolha sua carta 👇"}
      </p>
      <div className={`deck flex max-w-full gap-2 overflow-x-auto px-4 pt-4 pb-2 sm:gap-3 ${disabled ? "pointer-events-none opacity-40" : ""}`}>
        {deck.cards.map((c, i) => (
          <button
            key={c.value}
            className="deck-card shrink-0 cursor-pointer"
            data-selected={selected === c.value}
            onClick={() => onPick(c.value)}
            aria-label={`Votar ${c.label}`}
          >
            <span className="sway" style={{ ["--sway" as string]: `${-i * 0.27}s` }}>
              <PlayingCard card={c} theme={theme} tilt />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
