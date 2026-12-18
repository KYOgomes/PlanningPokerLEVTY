export type DeckCard = {
  /** Valor salvo no banco */
  value: string;
  /** O que aparece grande na carta */
  label: string;
  /** Legenda pequena (opcional) */
  sub?: string;
  /** Pontos usados na média / soma (null = não conta) */
  points: number | null;
  /** Frase curta no pé da carta (tema Pokémon) */
  flavor?: string;
  /** Imagem do personagem no lugar do emoji (ex.: "/pokemon/charmander.webp") */
  image?: string;
  /** Tipo Pokémon: define as cores da carta e o símbolo de energia */
  ptype?: PokeType;
};

export type PokeType = "fogo" | "planta" | "agua" | "pedra" | "psiquico" | "dragao";

/** Cores oficiais dos tipos (base) + cor escura para borda/sombra + símbolo de energia */
export const POKE_TYPES: Record<PokeType, { name: string; color: string; dark: string; icon: string }> = {
  fogo: { name: "Fogo", color: "#ee8130", dark: "#b1460f", icon: "🔥" },
  planta: { name: "Planta", color: "#7ac74c", dark: "#3f7d1f", icon: "🌿" },
  agua: { name: "Água", color: "#6390f0", dark: "#2c55b8", icon: "💧" },
  pedra: { name: "Pedra", color: "#b6a136", dark: "#6f6118", icon: "🪨" },
  psiquico: { name: "Psíquico", color: "#f95587", dark: "#b81f50", icon: "🔮" },
  dragao: { name: "Dragão", color: "#6f35fc", dark: "#3d12a8", icon: "🐉" },
};

export type Deck = {
  id: string;
  name: string;
  description: string;
  cards: DeckCard[];
};

const coffee: DeckCard = { value: "coffee", label: "☕", sub: "Pausa", points: null };
const extras: DeckCard[] = [{ value: "?", label: "?", sub: "Sei lá", points: null }, coffee];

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
    description: "O clássico: 1, 2, 3, 5, 8, 13 e ☕",
    cards: [1, 2, 3, 5, 8, 13].map((v) => n(v)).concat(coffee),
  },
  {
    id: "bichos",
    name: "Zoológico",
    description: "Do ratinho ao elefante 🐘",
    cards: [
      n(1, "🐀", "Rato"),
      n(2, "🐕", "Cachorro"),
      n(3, "🐎", "Cavalo"),
      n(5, "🦒", "Girafa"),
      n(8, "🐘", "Elefante"),
      ...extras,
    ],
  },
  {
    id: "pokemon",
    name: "Pokémon",
    description: "De Charmander a Mega Rayquaza (e Magikarp no café) ⚡",
    cards: [
      { ...n(1, "🦎", "Charmander"), ptype: "fogo", image: "/pokemon/charmander.webp", flavor: "Pequena, mas pega fogo se ninguém olhar." },
      { ...n(2, "🐸", "Ivysaur"), ptype: "planta", image: "/pokemon/ivysaur.webp", flavor: "Já cresceu um pouco, ainda sai rapidinho." },
      { ...n(3, "🐢", "Blastoise"), ptype: "agua", image: "/pokemon/blastoise.webp", flavor: "Casca dura: pede um pouco de atenção." },
      { ...n(5, "🦖", "Tyranitar"), ptype: "pedra", image: "/pokemon/tyranitar.webp", flavor: "Pesada. Vale quebrar em pedaços menores?" },
      // sem imagem ainda: usa o emoji até chegar o mew.png
      { ...n(8, "🐱", "Mew"), ptype: "psiquico", flavor: "Misteriosa: ninguém sabe o que tem dentro." },
      { ...n(13, "🐉", "Mega Rayquaza"), ptype: "dragao", image: "/pokemon/mega-rayquaza.webp", flavor: "Lendária. Se aparecer, chame o time todo." },
      {
        value: "coffee",
        label: "🐟",
        sub: "Magikarp",
        points: null,
        ptype: "agua",
        image: "/pokemon/magikarp.webp",
        flavor: "Splash! Não faz nada… hora do café ☕",
      },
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
