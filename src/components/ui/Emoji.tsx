import { emojiSrc, splitEmoji } from "@/lib/emoji";

/** Um emoji como imagem 3D (cai pro texto se não houver imagem). Tamanho acompanha a fonte. */
export function Emoji({ char, size = "1.2em", className = "" }: { char: string; size?: string | number; className?: string }) {
  const src = emojiSrc(char);
  if (!src) return <span className={className}>{char}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- webp minúsculo e estático, não precisa do otimizador
    <img
      src={src}
      alt={char}
      draggable={false}
      className={`inline-block select-none align-[-0.2em] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/** Texto com os emojis conhecidos trocados pelas imagens 3D. */
export function EmojiText({ text, size }: { text: string | number | null | undefined; size?: string }) {
  if (text == null) return null;
  return (
    <>
      {splitEmoji(String(text)).map((p, i) =>
        typeof p === "string" ? p : <Emoji key={i} char={p.emoji} size={size} />,
      )}
    </>
  );
}
