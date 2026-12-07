"use client";

import { emojiSrc } from "@/lib/emoji";

/** Efeitos visuais leves: tudo direto no DOM + Web Animations API (sem re-render do React). */

function layer() {
  let el = document.getElementById("fx-layer");
  if (!el) {
    el = document.createElement("div");
    el.id = "fx-layer";
    el.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:70;overflow:hidden";
    document.body.appendChild(el);
  }
  return el;
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function center(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Arremessa um emoji de quem jogou até o alvo, num arco, e faz o alvo "tremer". */
export function throwEmoji(emoji: string, fromId: string, toId: string) {
  const target = document.querySelector(`[data-seat="${toId}"]`);
  if (!target) return;
  const end = center(target);
  const source = fromId !== toId ? document.querySelector(`[data-seat="${fromId}"]`) : null;
  const start = source
    ? center(source)
    : {
        x: Math.random() < 0.5 ? -40 : window.innerWidth + 40,
        y: window.innerHeight * (0.3 + Math.random() * 0.4),
      };

  const src = emojiSrc(emoji);
  const el = document.createElement(src ? "img" : "span");
  if (el instanceof HTMLImageElement && src) {
    el.src = src;
    el.alt = emoji;
    el.width = el.height = 34;
  } else el.textContent = emoji;
  el.style.cssText = `position:absolute;left:0;top:0;font-size:34px;line-height:1;will-change:transform;filter:drop-shadow(0 4px 6px rgb(0 0 0 / .4))`;
  layer().appendChild(el);

  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const lift = Math.min(260, 80 + dist * 0.35);
  const spin = (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 360);
  const steps = 14;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = start.x + (end.x - start.x) * t - 17;
    const y = start.y + (end.y - start.y) * t - lift * 4 * t * (1 - t) - 17;
    frames.push({ transform: `translate(${x}px, ${y}px) rotate(${spin * t}deg) scale(${0.8 + 0.4 * Math.sin(Math.PI * t)})` });
  }
  const duration = reduced() ? 1 : Math.min(900, 420 + dist * 0.45);
  const anim = el.animate(frames, { duration, easing: "cubic-bezier(.35,.1,.55,1)", fill: "forwards" });

  anim.onfinish = () => {
    target.classList.remove("seat-hit");
    // força reflow para reiniciar a animação de tremida
    void (target as HTMLElement).offsetWidth;
    target.classList.add("seat-hit");
    setTimeout(() => target.classList.remove("seat-hit"), 500);

    const splat = el.animate(
      [
        { transform: `translate(${end.x - 17}px, ${end.y - 17}px) scale(1.1)`, opacity: 1 },
        { transform: `translate(${end.x - 17}px, ${end.y + 18}px) scale(1.6) rotate(${spin > 0 ? 25 : -25}deg)`, opacity: 0 },
      ],
      { duration: 520, easing: "ease-out", fill: "forwards" },
    );
    splat.onfinish = () => el.remove();
  };
}

const CONFETTI_COLORS = ["#7fb0ff", "#a6c8ff", "#4ade80", "#facc15", "#f472b6", "#ffffff"];

/** Chuva de confete rápida (consenso!). */
export function confetti(originEl?: Element | null) {
  if (reduced()) return;
  const origin = originEl ? center(originEl) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const root = layer();
  for (let i = 0; i < 70; i++) {
    const p = document.createElement("span");
    const size = 6 + Math.random() * 6;
    p.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size * 0.45}px;border-radius:2px;background:${
      CONFETTI_COLORS[i % CONFETTI_COLORS.length]
    }`;
    root.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const speed = 160 + Math.random() * 260;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed - 180;
    const a = p.animate(
      [
        { transform: `translate(${origin.x}px, ${origin.y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${origin.x + dx}px, ${origin.y + dy}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${origin.x + dx * 1.2}px, ${origin.y + dy + 320}px) rotate(${Math.random() * 1080}deg)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 600, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" },
    );
    a.onfinish = () => p.remove();
  }
}
