"use client";

import { useState } from "react";
import { DECKS, getDeck } from "@/lib/decks";
import { CARD_THEMES, getTheme } from "@/lib/themes";
import { Modal } from "./ui/Modal";
import { PlayingCard } from "./ui/PlayingCard";

/** Vitrine grande dos temas: dá pra trocar baralho, virar as cartas e brincar com o brilho. */
export function ThemePreviewModal({
  initialTheme,
  onClose,
  onUse,
}: {
  initialTheme: string;
  onClose: () => void;
  onUse: (themeId: string) => void;
}) {
  const [theme, setTheme] = useState(initialTheme);
  const [deckId, setDeckId] = useState("fibonacci");
  const [faceUp, setFaceUp] = useState(true);
  const deck = getDeck(deckId);
  const hand = deck.cards.filter((c) => c.points != null).slice(1, 6);

  return (
    <Modal open onClose={onClose} title="Prévia dos temas de carta" width="max-w-4xl">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {CARD_THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                theme === t.id
                  ? "border-levty-400 bg-levty-400 text-navy-950"
                  : "border-navy-600 text-slate-300 hover:border-levty-500 hover:text-white"
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>

        <div className="relative flex min-h-[320px] flex-col items-center justify-center gap-8 overflow-hidden rounded-3xl bg-navy-700 px-4 py-10 shadow-[inset_0_2px_0_rgb(255_255_255/.04)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(127_176_255/.12),transparent_65%)]" />
          <div className="relative flex items-end justify-center">
            {hand.map((c, i) => {
              const mid = (hand.length - 1) / 2;
              const rot = (i - mid) * 9;
              const lift = Math.abs(i - mid) * 10;
              return (
                <div
                  key={`${theme}-${deckId}-${c.value}`}
                  className="relative -mx-3 hover:z-10 sm:-mx-2"
                  style={{ transform: `rotate(${rot}deg) translateY(${lift}px)` }}
                >
                  <span className="sway" style={{ ["--sway" as string]: `${-i * 0.4}s` }}>
                    <PlayingCard card={c} theme={theme} size="xl" faceUp={faceUp} delay={i * 70} tilt />
                  </span>
                </div>
              );
            })}
          </div>
          <p className="relative text-xs text-slate-400">Passe o mouse nas cartas ✨</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label mb-0">Baralho</span>
            {DECKS.map((d) => (
              <button
                key={d.id}
                onClick={() => setDeckId(d.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  deckId === d.id ? "bg-navy-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button className="btn-outline" onClick={() => setFaceUp((f) => !f)}>
              🔄 Virar cartas
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                onUse(theme);
                onClose();
              }}
            >
              Usar “{getTheme(theme).name}”
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
