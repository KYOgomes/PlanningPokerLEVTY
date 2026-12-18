"use client";

import { motion } from "motion/react";
import { useRef } from "react";

/** Chave no localStorage; o script no <head> do layout lê antes de pintar (sem "piscar" o tema errado) */
export const THEME_KEY = "theme";

function toggleDarkMode() {
  const root = document.documentElement;
  const dark = root.classList.toggle("dark");
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {
    // modo privado sem storage: troca só nesta aba
  }
}

/**
 * Cordinha de luz: puxe a lâmpada para baixo (ou clique) para alternar claro/escuro.
 * Pendurada na borda de cima do header: o fio sobe até o topo e é cortado pelo overflow.
 */
export function LightPullThemeSwitcher({ className = "" }: { className?: string }) {
  // depois de arrastar, o navegador ainda dispara um "click": ignora esse para não trocar duas vezes
  const dragged = useRef(false);
  return (
    <div className={`relative flex w-8 shrink-0 items-end justify-center self-stretch overflow-hidden pb-2 ${className}`}>
      <motion.div
        role="button"
        aria-label="Alternar modo claro/escuro (puxe a cordinha)"
        title="Puxe para alternar claro/escuro"
        tabIndex={0}
        drag="y"
        dragDirectionLock
        onDragStart={() => (dragged.current = true)}
        onDragEnd={(_, info) => {
          if (info.offset.y > 0) toggleDarkMode();
          setTimeout(() => (dragged.current = false), 0);
        }}
        onClick={() => {
          if (!dragged.current) toggleDarkMode();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleDarkMode();
          }
        }}
        dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
        dragTransition={{ bounceStiffness: 500, bounceDamping: 15 }}
        dragElastic={0.075}
        whileDrag={{ cursor: "grabbing" }}
        className="relative h-5 w-5 cursor-grab rounded-full bg-[radial-gradient(circle_at_center,_#facc15,_#fcd34d,_#fef9c3)] shadow-[0_0_14px_5px_rgba(250,204,21,0.5)] outline-none focus-visible:ring-2 focus-visible:ring-levty-400 dark:bg-[radial-gradient(circle_at_35%_30%,_#cbd5e1,_#64748b_45%,_#1f2937)] dark:shadow-[0_0_0_1px_rgba(203,213,225,0.35),0_0_12px_2px_rgba(127,176,255,0.3)]"
      >
        <div className="absolute bottom-5 left-1/2 h-[9999px] w-0.5 -translate-x-1/2 bg-neutral-300 dark:bg-neutral-600" />
      </motion.div>
    </div>
  );
}
