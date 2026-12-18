"use client";

import type { PointerEvent } from "react";
import type { DeckCard } from "@/lib/decks";
import { getTheme } from "@/lib/themes";
import { LevtyMonogram } from "./Brand";
import { EmojiText } from "./Emoji";

const SUITS = ["♠", "♥", "♣", "♦"] as const;

/** Naipe estável por valor (o mesmo valor sempre ganha o mesmo naipe). */
function suitOf(value: string) {
  let h = 0;
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SUITS[h % 4];
}

/** Inclinação 3D + brilho seguindo o ponteiro (só mexe em variáveis CSS, sem re-render). */
function onTilt(e: PointerEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width;
  const py = (e.clientY - r.top) / r.height;
  el.style.setProperty("--rx", `${(px - 0.5) * 22}deg`);
  el.style.setProperty("--ry", `${(0.5 - py) * 22}deg`);
  el.style.setProperty("--mx", `${px * 100}%`);
}
function onTiltEnd(e: PointerEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  el.style.setProperty("--rx", "0deg");
  el.style.setProperty("--ry", "0deg");
}

export function PlayingCard({
  card,
  theme,
  faceUp = true,
  size = "md",
  delay = 0,
  tilt = false,
}: {
  card: DeckCard | null;
  theme: string;
  faceUp?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  delay?: number;
  /** Inclina e brilha seguindo o mouse */
  tilt?: boolean;
}) {
  const t = getTheme(theme);
  const corner = card ? (card.points != null && card.label !== String(card.points) ? card.points : card.label) : "";
  const suit = card ? suitOf(card.value) : "♠";
  const red = suit === "♥" || suit === "♦";
  const monoSize = { sm: 18, md: 22, lg: 30, xl: 42 }[size];

  return (
    <div
      className={`pcard ${size} theme-${t.id} ${tilt ? "tilt" : ""}`}
      data-flipped={!faceUp}
      style={{ ["--delay" as string]: `${delay}ms`, ...(card?.tint ? { ["--tint" as string]: card.tint } : {}) }}
      onPointerMove={tilt ? onTilt : undefined}
      onPointerLeave={tilt ? onTiltEnd : undefined}
    >
      <div className="pcard-inner">
        <div className="pcard-face pcard-front" data-red={red} data-pts={card?.points != null}>
          {card && (
            <>
              <span className="pcard-corner tl">
                <EmojiText text={corner} />
                <span className="pcard-suit">{suit}</span>
              </span>
              <span className="pcard-center">
                <span className="pcard-value">
                  <EmojiText text={card.label} size="1.45em" />
                </span>
                <span className="pcard-pip">{suit}</span>
                {card.sub && <span className="pcard-sub">{card.sub}</span>}
              </span>
              <span className="pcard-corner br">
                <EmojiText text={corner} />
                <span className="pcard-suit">{suit}</span>
              </span>
            </>
          )}
          <span className="pcard-shine" />
        </div>
        <div className="pcard-face pcard-back">
          {t.mark === "levty" ? (
            <LevtyMonogram height={monoSize} className="pcard-mark text-white" />
          ) : (
            <span className="pcard-mark">{t.mark}</span>
          )}
          <span className="pcard-shine" />
        </div>
      </div>
    </div>
  );
}
