import type { Metadata, Viewport } from "next";
import { Inter, Press_Start_2P } from "next/font/google";
import { Providers } from "@/components/providers/Providers";
import "./globals.css";

// Aplica o tema salvo antes da primeira pintura (padrão: escuro). Mesma chave de THEME_KEY (ui/animated-theme-toggler).
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.remove("dark")}catch(e){}`;

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Fonte pixelada do tema "Cassino Retrô" (sem preload: só baixa quando aparece)
const pixel = Press_Start_2P({ weight: "400", variable: "--font-pixel", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: "Levty Planning Poker",
  description: "Planning poker do time Levty — estimativas de sprint em tempo real.",
  openGraph: { title: "Levty Planning Poker", description: "Bora estimar? Entre na sala do time.", siteName: "Levty" },
};

export const viewport: Viewport = {
  themeColor: "#01061a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`dark ${inter.variable} ${pixel.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
