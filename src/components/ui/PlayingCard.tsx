"use client";

import type { PointerEvent } from "react";
import { POKE_TYPES, type DeckCard } from "@/lib/decks";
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

/** O que a carta "vale": os pontos, ☕ no café, ou o próprio rótulo (ex.: "?"). */
function equivOf(card: DeckCard) {
  if (card.points != null) return String(card.points);
  return card.value === "coffee" ? "☕" : card.label;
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
  const corner = card ? equivOf(card) : "";
  // carta com figura (Pokémon, bichos…): mostra o valor pequeno no canto superior direito
  const showBadge = !!card && (!!card.image || card.label !== corner);
  const suit = card ? suitOf(card.value) : "♠";
  const red = suit === "♥" || suit === "♦";
  const monoSize = { sm: 18, md: 22, lg: 30, xl: 42 }[size];
  const ptype = card?.ptype ? POKE_TYPES[card.ptype] : null;

  return (
    <div
      className={`pcard ${size} theme-${t.id} ${tilt ? "tilt" : ""}`}
      data-flipped={!faceUp}
      style={{
        ["--delay" as string]: `${delay}ms`,
        ...(ptype ? { ["--t" as string]: ptype.color, ["--t-dark" as string]: ptype.dark } : {}),
      }}
      onPointerMove={tilt ? onTilt : undefined}
      onPointerLeave={tilt ? onTiltEnd : undefined}
    >
      <div className="pcard-inner">
        <div className="pcard-face pcard-front" data-red={red} data-pts={card?.points != null}>
          {card && t.id === "pokemon" ? (
            <PokemonFace card={card} />
          ) : card && (
            <>
              {showBadge && (
                <span className="pcard-badge" title={`Vale ${corner}`}>
                  <EmojiText text={corner} size="1em" />
                </span>
              )}
              <span className="pcard-corner tl">
                <EmojiText text={corner} />
                <span className="pcard-suit">{suit}</span>
              </span>
              <span className="pcard-center">
                <span className="pcard-value">
                  {card.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- imagem estática pequena
                    <img className="pcard-img" src={card.image} alt={card.sub ?? card.label} draggable={false} />
                  ) : (
                    <EmojiText text={card.label} size="1.45em" />
                  )}
                </span>
                <span className="pcard-pip">{suit}</span>
                {card.sub && (
                  <span className="pcard-sub" title={card.sub}>
                    {card.sub.startsWith("Mega ") ? (
                      <>
                        <span className="pcard-sub-mega">Mega</span>
                        {card.sub.slice(5)}
                      </>
                    ) : (
                      card.sub
                    )}
                  </span>
                )}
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
            <LevtyMonogram height={monoSize} className="pcard-mark text-[#fff]" />
          ) : (
            <span className="pcard-mark">{t.mark}</span>
          )}
          <span className="pcard-shine" />
        </div>
      </div>
    </div>
  );
}

/** Frente estilo carta colecionável: nome e pontos no topo, janela de arte, frase no pé. */
function PokemonFace({ card }: { card: DeckCard }) {
  let h = 0;
  for (const ch of card.value) h = (h * 131 + ch.charCodeAt(0)) >>> 0;
  const isNumber = card.points != null && card.label === String(card.points);
  const type = card.ptype ? POKE_TYPES[card.ptype] : null;
  const full = card.sub ?? (isNumber ? "Estimativa" : "");
  // "Mega Rayquaza": "MEGA" pequeno em cima e o nome embaixo, para caber ao lado do número
  const mega = full.startsWith("Mega ");
  const name = mega ? full.slice(5) : full;
  return (
    <div className="pk" data-typed={!!type}>
      <div className="pk-top">
        <span
          className="pk-name"
          title={full}
          // número de 2 dígitos ocupa mais espaço no topo: o nome encolhe um pouco mais
          style={{
            ["--len" as string]: Math.max(name.length + (!isNumber && String(card.points ?? "").length > 1 ? 6 : 0), 1),
          }}
        >
          {mega && <b className="pk-mega">Mega</b>}
          {name}
        </span>
        <span className="pk-hp">
          {card.points != null && !isNumber && card.points}
          {card.points == null && card.label !== equivOf(card) && (
            <span className="pk-coffee" title={`Vale ${equivOf(card)}`}>
              <EmojiText text={equivOf(card)} size="1em" />
            </span>
          )}
          {type && (
            <span className="pk-energy" title={`Tipo ${type.name}`}>
              <EmojiText text={type.icon} size="1em" />
            </span>
          )}
        </span>
      </div>
      <div
        className="pk-art"
        style={{ ["--pk-x" as string]: `${h % 101}%`, ["--pk-y" as string]: `${(h >> 7) % 101}%` }}
      >
        <span className="pk-figure" data-img={!!card.image}>
          {card.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- imagem estática pequena
            <img src={card.image} alt={card.sub ?? card.label} draggable={false} />
          ) : (
            <EmojiText text={card.label} size="1em" />
          )}
        </span>
      </div>
      {type && <span className="pk-type">Pokémon tipo {type.name}</span>}
      {card.flavor && <p className="pk-flavor">{card.flavor}</p>}
    </div>
  );
}
