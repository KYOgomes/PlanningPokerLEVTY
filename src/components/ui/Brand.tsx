import type { CSSProperties } from "react";

/**
 * Logos da Levty usadas como máscara: a cor vem do `color` do texto (currentColor),
 * então dá pra deixar discreta (cinza) ou em destaque (azul) só com classes do Tailwind.
 */
function masked(src: string, ratio: number, height: number, className: string, label: string) {
  const style: CSSProperties = {
    height,
    width: Math.round(height * ratio),
    backgroundColor: "currentColor",
    maskImage: `url(${src})`,
    WebkitMaskImage: `url(${src})`,
    maskSize: "contain",
    WebkitMaskSize: "contain",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskPosition: "center",
    WebkitMaskPosition: "center",
  };
  return <span role="img" aria-label={label} className={`inline-block shrink-0 ${className}`} style={style} />;
}

/** Escrita "LEVTY" */
export function LevtyWordmark({ height = 14, className = "" }: { height?: number; className?: string }) {
  return masked("/brand/levty-wordmark.png", 390 / 107, height, className, "Levty");
}

/** Monograma "V" */
export function LevtyMonogram({ height = 16, className = "" }: { height?: number; className?: string }) {
  return masked("/brand/levty-v.png", 78 / 81, height, className, "Levty");
}
