"use client";

import dynamic from "next/dynamic";

/** Lâmpada parada, igual à de verdade, enquanto o "motion" (arrastar) carrega */
function StaticBulb() {
  return (
    <div className="relative flex w-8 shrink-0 items-end justify-center self-stretch overflow-hidden pb-2">
      <div className="relative h-5 w-5 rounded-full bg-[radial-gradient(circle_at_center,_#facc15,_#fcd34d,_#fef9c3)] shadow-[0_0_14px_5px_rgba(250,204,21,0.5)] dark:bg-[radial-gradient(circle_at_35%_30%,_#cbd5e1,_#64748b_45%,_#1f2937)] dark:shadow-[0_0_0_1px_rgba(203,213,225,0.35),0_0_12px_2px_rgba(127,176,255,0.3)]">
        <div className="absolute bottom-5 left-1/2 h-[9999px] w-0.5 -translate-x-1/2 bg-neutral-300 dark:bg-neutral-600" />
      </div>
    </div>
  );
}

const Pull = dynamic(() => import("./ui/light-pull-theme-switcher").then((m) => m.LightPullThemeSwitcher), {
  ssr: false,
  loading: () => <StaticBulb />,
});

/** Cordinha de luz (claro/escuro), carregada depois da página para não pesar o primeiro carregamento */
export function ThemePull({ className = "" }: { className?: string }) {
  // a margem fica num invólucro: o "loading" do dynamic não recebe props
  return (
    <div className={`flex self-stretch ${className}`}>
      <Pull />
    </div>
  );
}
