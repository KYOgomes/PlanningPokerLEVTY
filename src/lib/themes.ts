export type CardTheme = {
  id: string;
  name: string;
  /** Símbolo no verso da carta ("levty" = monograma V da Levty) */
  mark: string;
};

export const CARD_THEMES: CardTheme[] = [
  { id: "levty", name: "Levty Escuro", mark: "levty" },
  { id: "classico", name: "Clássico", mark: "♦" },
  { id: "carnaval", name: "Carnaval", mark: "🎭" },
  { id: "retro", name: "Cassino Retrô", mark: "★" },
  { id: "neon", name: "Neon", mark: "⚡" },
  { id: "natal", name: "Natal", mark: "🎄" },
  { id: "pokemon", name: "Pokémon", mark: "" },
];

export function getTheme(id: string | null | undefined): CardTheme {
  return CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
}

export const MEMBER_COLORS = [
  "#4ade80",
  "#60a5fa",
  "#f59e0b",
  "#f472b6",
  "#a78bfa",
  "#22d3ee",
  "#f87171",
  "#facc15",
];

export const THROWABLES = ["🍅", "💩", "🍆", "🛩️", "🩴", "🥚", "🤡", "😂", "👏", "❤️"];
