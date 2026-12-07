import type { DeckCard } from "@/lib/decks";
import { getTheme } from "@/lib/themes";
import { LevtyMonogram } from "./Brand";

export function PlayingCard({
  card,
  theme,
  faceUp = true,
  size = "md",
  delay = 0,
}: {
  card: DeckCard | null;
  theme: string;
  faceUp?: boolean;
  size?: "sm" | "md" | "lg";
  delay?: number;
}) {
  const t = getTheme(theme);
  const corner = card ? (card.points != null && card.label !== String(card.points) ? card.points : card.label) : "";
  return (
    <div
      className={`pcard ${size} theme-${t.id}`}
      data-flipped={!faceUp}
      style={{ ["--delay" as string]: `${delay}ms` }}
    >
      <div className="pcard-inner">
        <div className="pcard-face pcard-front">
          {card && (
            <>
              <span className="pcard-corner tl">{corner}</span>
              <span className="pcard-center">
                <span>{card.label}</span>
                {card.sub && <span className="pcard-sub">{card.sub}</span>}
              </span>
              <span className="pcard-corner br">{corner}</span>
            </>
          )}
        </div>
        <div className="pcard-face pcard-back">
          {t.mark === "levty" ? (
            <LevtyMonogram height={size === "sm" ? 18 : size === "lg" ? 30 : 22} className="pcard-mark text-white" />
          ) : (
            <span className="pcard-mark">{t.mark}</span>
          )}
        </div>
      </div>
    </div>
  );
}
