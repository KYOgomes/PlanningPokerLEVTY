"use client";

import dynamic from "next/dynamic";
import { Bungee } from "next/font/google";

// Fonte "gordinha" que fica bonita em 3D
const bungee = Bungee({ weight: "400", subsets: ["latin"] });
// next/font gera um nome próprio para a família (ex.: "'__Bungee_abc123', '__Bungee_Fallback_abc123'")
const family = bungee.style.fontFamily.split(",")[0].replace(/['"]/g, "").trim();

// three.js só é baixado no lobby e depois que a página já apareceu
const ChromeText = dynamic(() => import("./ui/3d-chrome-text"), {
  ssr: false,
  loading: () => <div className="aspect-[5.6] w-full" />,
});

/** "PLANNING POKER" em 3D cromado azul-claro (cores da Levty): letras sobem uma a uma, clique numa para girar. */
export function HeroTitle() {
  return (
    <div className="mx-auto w-full max-w-4xl px-2">
      <ChromeText
        text="Planning Poker"
        font={{ fontFamily: family, fontWeight: 400 }}
        faceTopColor="#f2f7ff"
        faceMidColor="#a6c8ff"
        faceBottomColor="#5b95f9"
        sideColor="#0c2466"
        edgeColor="#d6e6ff"
        reflectionColor="#7fb0ff"
        glintColor="#ffffff"
        shineColor="#eef5ff"
        riseDuration={1.1}
        stagger={0.08}
        lookAngle={6}
        curve={0.45}
        tracking={0.1}
        tilt={0.6}
      />
    </div>
  );
}
