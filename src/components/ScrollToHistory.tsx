"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Quanto é preciso "continuar rolando" no fim da página para abrir o histórico (px de roda) */
const GOAL = 520;

function atBottom() {
  const el = document.scrollingElement ?? document.documentElement;
  return window.innerHeight + window.scrollY >= el.scrollHeight - 4;
}

/** O evento veio de dentro de algo que rola sozinho (ex.: chat aberto)? Então não conta. */
function insideScroller(target: EventTarget | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * No fim do lobby, continuar rolando para baixo enche um indicador e, quando completa, abre o Histórico.
 * Funciona com rodinha/trackpad e arrastando no celular. Solte antes de completar e ele esvazia.
 */
export function ScrollToHistory({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [progress, setProgress] = useState(0);
  const amount = useRef(0);
  const decay = useRef(0);
  const done = useRef(false);

  useEffect(() => {
    router.prefetch("/historico");
  }, [router]);

  useEffect(() => {
    if (disabled) return;
    let touchY: number | null = null;
    let touchBase = 0;

    const set = (v: number) => {
      amount.current = Math.max(0, v);
      setProgress(Math.min(1, amount.current / GOAL));
      if (amount.current >= GOAL && !done.current) {
        done.current = true;
        router.push("/historico");
      }
    };
    // parou de rolar: o indicador vai esvaziando
    const scheduleDecay = () => {
      window.clearTimeout(decay.current);
      decay.current = window.setTimeout(function drain() {
        if (done.current || amount.current <= 0) return;
        set(amount.current - GOAL * 0.08);
        decay.current = window.setTimeout(drain, 16);
      }, 450);
    };

    const onWheel = (e: WheelEvent) => {
      if (done.current || insideScroller(e.target)) return;
      if (e.deltaY <= 0) {
        if (amount.current > 0) set(amount.current + e.deltaY * 2);
        return;
      }
      if (!atBottom()) return;
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      set(amount.current + Math.min(px, 120));
      scheduleDecay();
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = atBottom() && !insideScroller(e.target) ? e.touches[0].clientY : null;
      touchBase = amount.current;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchY == null || done.current) return;
      set(touchBase + (touchY - e.touches[0].clientY) * 3.2);
    };
    const onTouchEnd = () => {
      touchY = null;
      scheduleDecay();
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.clearTimeout(decay.current);
    };
  }, [disabled, router]);

  const active = progress > 0.02;
  return (
    <div className="flex flex-col items-center gap-2 pb-6 text-xs text-slate-500" aria-hidden>
      <div
        className={`flex items-center gap-2 transition-colors duration-200 ${active ? "text-levty-300" : ""}`}
        style={{ transform: `translateY(${-progress * 10}px)` }}
      >
        <span className={active ? "" : "animate-bounce"}>↓</span>
        {progress >= 1 ? "Abrindo o histórico…" : active ? "Continue rolando para ver o histórico" : "Role para ver as sprints passadas"}
      </div>
      <div className="h-1 w-40 overflow-hidden rounded-full bg-navy-800">
        <div className="h-full rounded-full bg-levty-400" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}
