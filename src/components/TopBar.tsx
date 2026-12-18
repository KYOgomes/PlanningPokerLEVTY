"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LevtyWordmark } from "./ui/Brand";
import { Logo } from "./ui/Icons";
import { ThemePull } from "./ThemePull";
import { UserMenu } from "./UserMenu";

export function TopBar() {
  const path = usePathname();
  const link = (href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
        path === href ? "bg-navy-800 text-white" : "text-slate-400 hover:text-white"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <header className="sticky top-0 z-20 border-b border-navy-800 bg-navy-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="hidden text-lg font-bold text-white sm:inline">Planning Poker</span>
            <span className="hidden h-5 w-px bg-navy-600 sm:inline-block" />
            <LevtyWordmark height={12} className="hidden text-slate-400 sm:inline-block" />
          </Link>
          <nav className="flex gap-1">
            {link("/", "Sprints")}
            {link("/historico", "Histórico")}
          </nav>
        </div>
        <div className="flex items-center gap-2 self-stretch">
          <ThemePull className="-my-3" />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
