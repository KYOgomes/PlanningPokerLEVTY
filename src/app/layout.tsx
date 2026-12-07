import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers/Providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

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
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
