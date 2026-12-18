/**
 * Emojis 3D (Microsoft Fluent Emoji, licença MIT) servidos de /public/emoji.
 * Qualquer emoji fora desta lista continua aparecendo como texto normal.
 */
const FILES: Record<string, string> = {
  "🐀": "rat",
  "🐕": "dog",
  "🐎": "horse",
  "🦒": "giraffe",
  "🐘": "elephant",
  "☕": "coffee",
  "😎": "sunglasses",
  "🙂": "smile",
  "🤔": "thinking",
  "😅": "sweat",
  "😰": "anxious",
  "🔥": "fire",
  "🌋": "volcano",
  "💀": "skull",
  "🍬": "candy",
  "🍪": "cookie",
  "🌭": "hotdog",
  "🍕": "pizza",
  "🍔": "burger",
  "🍖": "meat",
  "🎂": "cake",
  "🦃": "turkey",
  "🍅": "tomato",
  "👏": "clap",
  "❤": "heart",
  "🚀": "rocket",
  "🎉": "party",
  "😂": "joy",
  "🧻": "paper",
  "💩": "poop",
  "🍆": "eggplant",
  "🛩": "plane",
  "🩴": "sandal",
  "🤡": "clown",
  "🥚": "egg",
  "🦎": "lizard",
  "🐸": "frog",
  "🐢": "turtle",
  "🦖": "trex",
  "🐱": "cat",
  "🐉": "dragon",
  "🐟": "fish",
  // tipos Pokémon
  "💧": "droplet",
  "🌿": "herb",
  "🪨": "rock",
  "🔮": "crystal",
};

const strip = (s: string) => s.replace(/️/g, "");

export function emojiSrc(char: string): string | null {
  const f = FILES[strip(char)];
  return f ? `/emoji/${f}.webp` : null;
}

const RE = new RegExp(
  `(${Object.keys(FILES)
    .sort((a, b) => b.length - a.length)
    .join("|")})\\uFE0F?`,
  "gu",
);

/** Quebra um texto em pedaços: strings normais e emojis que têm imagem. */
export function splitEmoji(text: string): Array<{ emoji: string; src: string } | string> {
  const out: Array<{ emoji: string; src: string } | string> = [];
  let last = 0;
  for (const m of text.matchAll(RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ emoji: m[0], src: emojiSrc(m[0])! });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
