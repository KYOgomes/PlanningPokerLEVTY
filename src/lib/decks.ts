export type DeckCard = {
  /** Valor salvo no banco */
  value: string;
  /** O que aparece grande na carta */
  label: string;
  /** Legenda pequena (opcional) */
  sub?: string;
  /** Pontos usados na média / soma (null = não conta) */
  points: number | null;
};

export type Deck = {
  id: string;
  name: string;
  description: string;
  cards: DeckCard[];
};

const extras: DeckCard[] = [
  { value: "?", label: "?", sub: "Sei lá", points: null },
  { value: "coffee", label: "☕", sub: "Pausa", points: null },
];

const n = (v: number, label?: string, sub?: string): DeckCard => ({
  value: String(v),
  label: label ?? String(v),
  sub,
  points: v,
});

export const DECKS: Deck[] = [
  {
    id: "fibonacci",
    name: "Fibonacci",
    description: "O clássico: 0, 1, 2, 3, 5, 8, 13…",
    cards: [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89].map((v) => n(v)).concat(extras),
  },
  {
    id: "bichos",
    name: "Zoológico",
    description: "Do tamanho de uma formiga ao de uma baleia 🐳",
    cards: [
      n(1, "🐜", "Formiga"),
      n(2, "🐭", "Rato"),
      n(3, "🐱", "Gato"),
      n(5, "🐶", "Cachorro"),
      n(8, "🐴", "Cavalo"),
      n(13, "🦒", "Girafa"),
      n(21, "🐘", "Elefante"),
      n(40, "🐳", "Baleia"),
      n(100, "🦖", "Dinossauro"),
      ...extras,
    ],
  },
  {
    id: "caos",
    name: "Escala do Caos",
    description: "Do “moleza” ao “RIP” 💀",
    cards: [
      n(1, "😎", "Moleza"),
      n(2, "🙂", "Suave"),
      n(3, "🤔", "Hmm"),
      n(5, "😅", "Eita"),
      n(8, "😰", "Vixe"),
      n(13, "🔥", "Pegou fogo"),
      n(21, "🌋", "Apocalipse"),
      n(40, "💀", "RIP"),
      ...extras,
    ],
  },
  {
    id: "fome",
    name: "Nível de Fome",
    description: "Quanto essa tarefa vai te comer? 🍕",
    cards: [
      n(1, "🍬", "Bala"),
      n(2, "🍪", "Biscoito"),
      n(3, "🌭", "Dogão"),
      n(5, "🍕", "Pizza"),
      n(8, "🍔", "Combo"),
      n(13, "🍖", "Churrasco"),
      n(21, "🎂", "Festa"),
      n(40, "🦃", "Ceia de Natal"),
      ...extras,
    ],
  },
  {
    id: "camisetas",
    name: "Camisetas",
    description: "PP, P, M, G, GG…",
    cards: [
      n(1, "PP"),
      n(2, "P"),
      n(3, "M"),
      n(5, "G"),
      n(8, "GG"),
      n(13, "XG"),
      n(21, "XXG"),
      ...extras,
    ],
  },
];

export function getDeck(id: string | null | undefined): Deck {
  return DECKS.find((d) => d.id === id) ?? DECKS[0];
}

export function findCard(deck: Deck, value: string | null | undefined): DeckCard | null {
  if (value == null) return null;
  return (
    deck.cards.find((c) => c.value === value) ?? {
      value,
      label: value === "coffee" ? "☕" : value,
      points: Number.isFinite(Number(value)) ? Number(value) : null,
    }
  );
}

export function cardPoints(value: string | null | undefined): number | null {
  if (value == null || value === "?" || value === "coffee") return null;
  const v = Number(value);
  return Number.isFinite(v) ? v : null;
}

/** Texto curto para uma estimativa ("5 pts · 🐶") */
export function estimateLabel(deck: Deck, value: string | null | undefined) {
  if (value == null) return "—";
  const c = findCard(deck, value);
  if (!c) return value;
  if (c.points == null) return c.label;
  return c.label === String(c.points) ? `${c.points}` : `${c.label} ${c.points}`;
}
