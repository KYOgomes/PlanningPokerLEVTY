"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import type { Sprint } from "@/lib/types";
import { Dropdown, MenuItem } from "../ui/Dropdown";
import { IconChevronDown, IconEdit, IconHistory, IconHome, IconPlus, Logo } from "../ui/Icons";

export function SprintSwitcher({ sprint, onNew, onEdit }: { sprint: Sprint; onNew: (all: Sprint[]) => void; onEdit: () => void }) {
  const router = useRouter();
  const [list, setList] = useState<Sprint[] | null>(null);

  async function loadList() {
    const { data } = await getSupabase().from("sprints").select("*").order("created_at", { ascending: false }).limit(30);
    setList((data as Sprint[]) ?? []);
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      <Link href="/" className="shrink-0 transition hover:scale-105" title="Início">
        <Logo size={38} />
      </Link>
      <Dropdown
        width="w-72"
        trigger={(open) => (
          <button className="flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-navy-800" onClick={() => !open && loadList()}>
            <span className="truncate text-xl font-bold text-white sm:text-2xl">{sprint.name}</span>
            {sprint.status === "closed" && (
              <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 uppercase">encerrada</span>
            )}
            <IconChevronDown size={18} className={`shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuItem onClick={() => (close(), onEdit())}>
              <IconEdit size={17} /> Editar esta sprint
            </MenuItem>
            <MenuItem onClick={() => (close(), onNew(list ?? []))}>
              <IconPlus size={17} /> Nova sprint
            </MenuItem>
            <div className="my-1 h-px bg-navy-700" />
            <p className="px-3 py-1 text-[11px] font-semibold text-slate-500 uppercase">Trocar de sala</p>
            <div className="max-h-60 overflow-y-auto">
              {!list && <p className="px-3 py-2 text-sm text-slate-500">Carregando…</p>}
              {list
                ?.filter((s) => s.status === "active")
                .map((s) => (
                  <MenuItem key={s.id} active={s.id === sprint.id} onClick={() => (close(), router.push(`/sprint/${s.id}`))}>
                    <span className="truncate">{s.name}</span>
                  </MenuItem>
                ))}
            </div>
            <div className="my-1 h-px bg-navy-700" />
            <MenuItem onClick={() => (close(), router.push("/"))}>
              <IconHome size={17} /> Início
            </MenuItem>
            <MenuItem onClick={() => (close(), router.push("/historico"))}>
              <IconHistory size={17} /> Histórico
            </MenuItem>
          </>
        )}
      </Dropdown>
    </div>
  );
}
