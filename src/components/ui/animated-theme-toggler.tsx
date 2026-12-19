"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { IconMoon, IconSun } from "./Icons";

/** Chave no localStorage; o script no <head> do layout lê antes de pintar (sem "piscar" o tema errado) */
export const THEME_KEY = "theme";

const isDark = () => document.documentElement.classList.contains("dark");

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {
    // modo privado sem storage: troca só nesta aba
  }
}

type AnimatedThemeTogglerProps = { className?: string };

/**
 * Botão sol/lua: troca claro/escuro com um círculo que se expande a partir do botão
 * (View Transitions). Navegadores sem suporte ou "reduzir movimento" trocam na hora.
 */
export const AnimatedThemeToggler = ({ className = "" }: AnimatedThemeTogglerProps) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  // só monta no cliente (ThemeToggle usa dynamic ssr:false), então pode ler o <html> direto
  const [darkMode, setDarkMode] = useState(isDark);

  // segue mudanças de tema feitas por fora (outra aba não, mas outro botão sim)
  useEffect(() => {
    const observer = new MutationObserver(() => setDarkMode(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const onToggle = useCallback(async () => {
    const button = buttonRef.current;
    if (!button) return;
    const toggled = !darkMode;
    const swap = () => {
      setDarkMode(toggled);
      applyTheme(toggled);
    };

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduce) return swap();

    await document.startViewTransition(() => flushSync(swap)).ready;

    const { left, top, width, height } = button.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 700, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
    );
  }, [darkMode]);

  return (
    <button
      ref={buttonRef}
      onClick={onToggle}
      type="button"
      aria-label={darkMode ? "Mudar para o modo claro" : "Mudar para o modo escuro"}
      title={darkMode ? "Modo claro" : "Modo escuro"}
      className={`icon-btn flex items-center justify-center rounded-full outline-none ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {darkMode ? (
          <motion.span
            key="sun"
            className="flex"
            initial={{ opacity: 0, scale: 0.55, rotate: 25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.33 }}
          >
            <IconSun />
          </motion.span>
        ) : (
          <motion.span
            key="moon"
            className="flex"
            initial={{ opacity: 0, scale: 0.55, rotate: -25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.33 }}
          >
            <IconMoon />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
};
