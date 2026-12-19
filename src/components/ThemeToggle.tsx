"use client";

import dynamic from "next/dynamic";
import { IconMoon, IconSun } from "./ui/Icons";

/** Ícone parado (sol no escuro, lua no claro) enquanto o "motion" carrega; o CSS decide qual mostrar */
function StaticToggle() {
  return (
    <span className="icon-btn flex items-center justify-center rounded-full" aria-hidden>
      <span className="hidden dark:flex">
        <IconSun />
      </span>
      <span className="flex dark:hidden">
        <IconMoon />
      </span>
    </span>
  );
}

const Toggler = dynamic(() => import("./ui/animated-theme-toggler").then((m) => m.AnimatedThemeToggler), {
  ssr: false,
  loading: () => <StaticToggle />,
});

/** Botão claro/escuro, carregado depois da página para não pesar o primeiro carregamento */
export function ThemeToggle() {
  return <Toggler />;
}
