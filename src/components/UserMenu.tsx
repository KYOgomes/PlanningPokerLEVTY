"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { displayName } from "@/lib/types";
import { ProfileModal } from "./ProfileModal";
import { useAuth } from "./providers/AuthProvider";
import { useToast } from "./providers/ToastProvider";
import { Avatar } from "./ui/Avatar";
import { Dropdown, MenuItem } from "./ui/Dropdown";
import { IconBell, IconChevronDown, IconHistory, IconHome, IconLogout, IconPalette } from "./ui/Icons";

export function UserMenu() {
  const { me, signOut } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState(false);

  async function enableNotifications() {
    if (!("Notification" in window)) return toast({ title: "Seu navegador não suporta notificações" });
    const p = await Notification.requestPermission();
    toast({ title: p === "granted" ? "Notificações ativadas 🔔" : "Notificações bloqueadas no navegador" });
  }

  return (
    <>
      <Dropdown
        align="right"
        width="w-56"
        trigger={(open) => (
          <button className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-navy-800">
            <Avatar member={me} size={32} />
            <span className="hidden font-semibold text-white sm:inline">{displayName(me)}</span>
            <IconChevronDown size={16} className={`text-slate-400 transition ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-3 py-2 text-xs text-slate-500">{me.full_name}</div>
            <MenuItem onClick={() => (close(), setProfile(true))}>
              <IconPalette size={17} /> Perfil e tema das cartas
            </MenuItem>
            <MenuItem onClick={() => (close(), router.push("/"))}>
              <IconHome size={17} /> Início
            </MenuItem>
            <MenuItem onClick={() => (close(), router.push("/historico"))}>
              <IconHistory size={17} /> Histórico de sprints
            </MenuItem>
            <MenuItem onClick={() => (close(), enableNotifications())}>
              <IconBell size={17} /> Ativar notificações
            </MenuItem>
            <div className="my-1 h-px bg-navy-700" />
            <MenuItem danger onClick={() => (close(), signOut())}>
              <IconLogout size={17} /> Sair
            </MenuItem>
          </>
        )}
      </Dropdown>
      {profile && <ProfileModal open onClose={() => setProfile(false)} />}
    </>
  );
}
